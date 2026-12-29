package aisroilov.health.phone

import android.annotation.SuppressLint
import android.app.AlarmManager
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
import android.os.Build.MANUFACTURER
import android.os.Build.VERSION.SDK_INT
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import java.util.UUID

private const val TAG = "ScaleScanner"
private const val AFTER_FAILURE_MS = 60_000L
/** Xiaomi's own error, when it lets no scan begin in the background, such as while the phone starts. */
private const val REFUSED_BY_XIAOMI = 100

private val XIAOMI = ParcelUuid(UUID.fromString("0000fe95-0000-1000-8000-00805f9b34fb"))

/** The chip itself drops everything else, so the scale's saying three times a second that it is there wakes nobody. */
private val FILTERS = ScalePackets.STARTS.map { ScanFilter.Builder().setServiceData(XIAOMI, it, ScalePackets.MASK).build() }

/**
 * A packet is on air for about a second. From Android 13 on, "balanced" listens for 183 ms of every 730, also with the
 * screen off: every packet falls into a window, with several of its repeats, for a quarter of the battery. Before 13 it
 * is 1 s of every 4, which misses half of them, so there the radio has to listen all the time. "Low power" misses
 * most on any. Being told of the first match only would never be stopped, but hides a weigh-in's second packet.
 */
private val REGULAR = ScanSettings.Builder()
    .setScanMode(if (SDK_INT >= 33) ScanSettings.SCAN_MODE_BALANCED else ScanSettings.SCAN_MODE_LOW_LATENCY)
    .build()

/**
 * Android slows down a scan after 10 minutes, before 14 after 30, and Google can shorten that from afar: 5 were seen. So
 * ours begins anew before. Its clock and a handler's stand still alike while the phone sleeps, so nothing has to wake it.
 */
private const val RENEW_REGULAR_MS = 4 * 60_000L

/**
 * How often the chip is asked for what it collected, the shortest Android allows. Until then it leaves out repeats, but
 * keeps both packets of a weigh-in, as they differ.
 */
private const val COLLECT_MS = 5_000L
/** Time enough for its answer. */
private const val ANSWER_MS = 1_000L
/** Android doesn't slow this one down. It only begins anew in case it stopped unnoticed. */
private const val RENEW_COLLECTING_MS = 60 * 60_000L

/** Where the chip collects, "low latency" has the windows of "balanced", and "balanced" only those of "low power". */
private val COLLECTING = ScanSettings.Builder()
    .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
    .setReportDelay(COLLECT_MS)
    .build()

/**
 * Hears the scale's packets whenever Bluetooth is on: with a regular scan, or by asking the chip for what it collected.
 * All of it on the main thread.
 */
class ScaleScanner(private val context: Context, private val heard: (Packet) -> Unit) {
    private val alarms = context.getSystemService(AlarmManager::class.java)
    private val awake = context.getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "family-health:collect")
        .apply { setReferenceCounted(false) }
    private val handler = Handler(Looper.getMainLooper())
    private val recent = RecentPackets()

    /** The scan's, or null when there is none to stop. */
    private var callback: Callback? = null
    /** By the clock that goes on while the phone sleeps. */
    private var renewCollectingAt = 0L

    private val somethingTurned = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = listen()
    }
    private val renew = Runnable { listen() }
    private val alarm = AlarmManager.OnAlarmListener { if (Status.listening) collect() else listen() }

    init {
        val turns = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
        // A scan that began with location off stays deaf when it comes on
        if (SDK_INT < 31) turns.addAction(LocationManager.MODE_CHANGED_ACTION)
        context.registerReceiver(somethingTurned, turns)
    }

    fun close() {
        context.unregisterReceiver(somethingTurned)
        handler.removeCallbacks(renew)
        alarms.cancel(alarm)
        Status.listening = false
    }

    /** Begins, or begins anew. */
    // The permission is checked when the service starts; when it is taken away later, Android ends the app
    @SuppressLint("MissingPermission")
    fun listen() {
        handler.removeCallbacks(renew)
        alarms.cancel(alarm)
        val adapter = context.getSystemService(BluetoothManager::class.java).adapter?.takeIf { it.isEnabled }
        val scanner = adapter?.bluetoothLeScanner
        if (scanner == null || isLocationOff(context)) return listening(false)

        val collects = chipCollects(adapter)
        // First stop, then start: Android counts the time of all of an app's scans that overlap
        callback?.let(scanner::stopScan)
        callback = Callback().also { scanner.startScan(FILTERS, if (collects) COLLECTING else REGULAR, it) }
        if (collects) {
            renewCollectingAt = SystemClock.elapsedRealtime() + RENEW_COLLECTING_MS
            wakeIn(COLLECT_MS)
        } else {
            handler.postDelayed(renew, RENEW_REGULAR_MS)
        }
        listening(true)
    }

    /**
     * Xiaomi stops every scan while the screen is off, and slows it down after 100 s. But it leaves alone what the chip
     * collects by itself. It only hands that over minutes late, as it puts off alarms. Not exact ones, so with one we ask for it.
     */
    private fun chipCollects(adapter: BluetoothAdapter) =
        SDK_INT >= 33 && MANUFACTURER.equals("Xiaomi", ignoreCase = true) && adapter.isOffloadedScanBatchingSupported

    @SuppressLint("MissingPermission")
    private fun collect() {
        awake.acquire(ANSWER_MS)
        context.getSystemService(BluetoothManager::class.java).adapter?.bluetoothLeScanner?.flushPendingScanResults(callback)
        // Not at once: what isn't handed over when a scan ends is lost
        if (renewIsDue()) handler.postDelayed(renew, ANSWER_MS / 2)
        wakeIn(COLLECT_MS)
    }

    private fun renewIsDue() = SystemClock.elapsedRealtime() >= renewCollectingAt

    // An alarm, as a handler's time stands still while the phone sleeps
    private fun wakeIn(ms: Long) =
        alarms.setExact(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + ms, TAG, alarm, handler)

    /** Says so also when nothing changed: why it doesn't listen may have. */
    private fun listening(now: Boolean) {
        Status.listening = now
        Status.changed()
    }

    /** A new one for each scan, so that a late failure of an earlier one isn't taken for this one's. */
    private inner class Callback : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) = pass(result)

        override fun onBatchScanResults(results: List<ScanResult>) {
            results.sortedBy { it.timestampNanos }.forEach(::pass)
            // The answer comes also when it is empty, so the phone needn't stay awake for all of ANSWER_MS
            if (!renewIsDue()) awake.release()
        }

        override fun onScanFailed(errorCode: Int) {
            Log.w(TAG, "Not listening ($errorCode)")
            if (this != callback) return
            // Its number is another app's by now: to stop this one would stop theirs, and they would then stop ours
            if (errorCode == REFUSED_BY_XIAOMI) callback = null
            listening(false)
            wakeIn(AFTER_FAILURE_MS)
        }
    }

    private fun pass(result: ScanResult) {
        val data = result.scanRecord?.getServiceData(XIAOMI) ?: return
        if (!ScalePackets.wants(data)) return
        val packet = Packet(
            address = result.device.address,
            data = data.joinToString("") { "%02x".format(it) },
            rssi = result.rssi,
            heardAt = result.timestampNanos / 1_000_000,
        )
        if (!recent.add(packet)) return
        Log.i(TAG, "Heard")
        heard(packet)
    }
}
