package aisroilov.health.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent

private const val CHANNEL = "listening"
private const val NOTIFICATION = 1

/** Keeps the app running for as long as the phone is on, so that it hears the scale and posts its packets. */
class ScaleService : Service() {
    private lateinit var sender: PacketSender
    private lateinit var scanner: ScaleScanner
    private val notifications by lazy { getSystemService(NotificationManager::class.java) }
    private val watcher = { notifications.notify(NOTIFICATION, notification()) }

    override fun onCreate() {
        sender = PacketSender(this)
        scanner = ScaleScanner(this, sender::send)
        notifications.createNotificationChannel(NotificationChannel(CHANNEL, "Listening for the scale", NotificationManager.IMPORTANCE_LOW))
        Status.watch(watcher)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android starts it again by itself, also after the permission was taken away
        if (missingPermission(this) != null) {
            stopSelf()
            return START_NOT_STICKY
        }
        startForeground(NOTIFICATION, notification())
        if (!Status.listening) scanner.listen()
        return START_STICKY
    }

    override fun onDestroy() {
        Status.unwatch(watcher)
        scanner.close()
        sender.close()
    }

    override fun onBind(intent: Intent?) = null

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
        /** Starts it, unless it would hear nothing. */
        fun start(context: Context) {
            if (missingPermission(context) == null) context.startForegroundService(Intent(context, ScaleService::class.java))
        }
    }
}
