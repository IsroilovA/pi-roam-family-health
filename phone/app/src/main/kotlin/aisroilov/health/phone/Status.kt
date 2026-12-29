package aisroilov.health.phone

import android.content.Context
import android.os.Handler
import android.os.Looper

/** How it goes, for the screen and the notification. */
object Status {
    const val NO_ANSWER = 0
    const val NO_NETWORK = -1

    @Volatile var listening = false

    /** While packets wait: the last answer to them, or one of the above. */
    @Volatile var waitingFor: Int? = null

    private val main = Handler(Looper.getMainLooper())
    private val watchers = mutableSetOf<() -> Unit>()

    /** `watcher` is called on the main thread, from which this is too. */
    fun watch(watcher: () -> Unit) = watchers.add(watcher)

    fun unwatch(watcher: () -> Unit) = watchers.remove(watcher)

    fun changed() {
        main.post { watchers.forEach { it() } }
    }

    fun sent(context: Context) = store(context).edit().putLong("lastSent", System.currentTimeMillis()).apply()

    /** When the Pi last took something, or null. */
    fun lastSent(context: Context): Long? = store(context).getLong("lastSent", 0).takeIf { it != 0L }

    /** Readable before the phone is first unlocked too. */
    private fun store(context: Context) =
        context.createDeviceProtectedStorageContext().getSharedPreferences("status", Context.MODE_PRIVATE)
}
