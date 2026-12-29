package aisroilov.health.phone

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.location.LocationManager
import android.os.Build.VERSION.SDK_INT
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import android.util.Log
import java.util.UUID

private const val TAG = "ScaleService"
private const val CHANNEL = "listening"
private const val NOTIFICATION = 1
private val XIAOMI = ParcelUuid(UUID.fromString("0000fe95-0000-1000-8000-00805f9b34fb"))

/**
 * Android stops or slows down a scan after 10 minutes, before 14 after 30, so ours begins anew before that. Its clock and
 * this handler's stand still alike while the phone sleeps, so nothing has to wake it.
 */
private const val RENEW_MS = 9 * 60_000L
private const val AFTER_FAILURE_MS = 60_000L

/** Hears the scale for as long as the phone is on, and has its packets posted. */
class ScaleService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val recent = RecentPackets()
    private lateinit var sender: PacketSender

    private val callback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) = heard(result)

        override fun onScanFailed(errorCode: Int) {
            Log.w(TAG, "Not listening ($errorCode)")
            listening(false)
            listenIn(AFTER_FAILURE_MS)
        }
    }

    private val somethingTurned = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = listen()
    }

    private val listen = Runnable { listen() }
    private val watcher = ::updateNotification

    override fun onCreate() {
        sender = PacketSender(this)
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL, "Listening for the scale", NotificationManager.IMPORTANCE_LOW))
        val turns = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
        // A scan that began with location off stays deaf when it comes on
        if (SDK_INT < 31) turns.addAction(LocationManager.MODE_CHANGED_ACTION)
        registerReceiver(somethingTurned, turns)
        Status.watch(watcher)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android starts it again by itself, also after the permission was taken away
        if (missingPermission(this) != null) {
            stopSelf()
            return START_NOT_STICKY
        }
        startForeground(NOTIFICATION, notification())
        if (!Status.listening) listen()
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(listen)
        Status.unwatch(watcher)
        Status.listening = false
        unregisterReceiver(somethingTurned)
        sender.close()
    }

    override fun onBind(intent: Intent?) = null

    // Checked at the start; when it is taken away later, Android ends the app
    @SuppressLint("MissingPermission")
    private fun listen() {
        val scanner = getSystemService(BluetoothManager::class.java).adapter?.takeIf { it.isEnabled }?.bluetoothLeScanner
        val hears = scanner != null && !isLocationOff(this)
        if (hears) {
            // First stop, then start: Android counts the time of all of an app's scans that overlap
            scanner.stopScan(callback)
            scanner.startScan(filters, settings, callback)
            listenIn(RENEW_MS)
        }
        listening(hears)
    }

    private fun listenIn(ms: Long) {
        handler.removeCallbacks(listen)
        handler.postDelayed(listen, ms)
    }

    private fun listening(now: Boolean) {
        if (Status.listening == now) return
        Status.listening = now
        Status.changed()
    }

    private fun heard(result: ScanResult) {
        val data = result.scanRecord?.getServiceData(XIAOMI) ?: return
        if (!ScalePackets.count(data)) return
        val packet = Packet(
            address = result.device.address,
            data = data.joinToString("") { "%02x".format(it) },
            rssi = result.rssi,
            heardAt = result.timestampNanos / 1_000_000,
        )
        if (!recent.add(packet)) return
        Log.i(TAG, "Heard")
        sender.send(packet)
    }

    private fun updateNotification() =
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION, notification())

    private fun notification(): Notification =
        Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.logo)
            .setContentTitle(if (Status.listening) "Listening for the scale" else "Not listening for the scale")
            .setContentText(problemOf(this)?.text)
            .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .build()

    companion object {
        /** The chip itself drops everything else, so the scale's saying three times a second that it is there wakes nobody. */
        private val filters = ScalePackets.STARTS.map { ScanFilter.Builder().setServiceData(XIAOMI, it, ScalePackets.MASK).build() }

        /**
         * A packet is on air for about a second. From Android 13 on, "balanced" listens for 183 ms of every 730, also with the
         * screen off: every packet falls into a window, with several of its repeats, for a quarter of the battery. Before 13 it
         * is 1 s of every 4, which misses half of them, so there the radio has to listen all the time. "Low power" misses
         * most on any. Being told of the first match only would never be stopped, but hides a weigh-in's second packet.
         */
        private val settings = ScanSettings.Builder()
            .setScanMode(if (SDK_INT >= 33) ScanSettings.SCAN_MODE_BALANCED else ScanSettings.SCAN_MODE_LOW_LATENCY)
            .build()

        /** Starts it, unless it would hear nothing. */
        fun start(context: Context) {
            if (missingPermission(context) == null) context.startForegroundService(Intent(context, ScaleService::class.java))
        }
    }
}
