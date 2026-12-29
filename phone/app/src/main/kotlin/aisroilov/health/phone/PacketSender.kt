package aisroilov.health.phone

import android.app.AlarmManager
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

private const val TAG = "PacketSender"
private const val TIMEOUT_MS = 10_000
/** The board waits 1 s, but no alarm comes sooner than this. */
private const val FIRST_WAIT_MS = 5_000L
private const val LONGEST_WAIT_MS = 60_000L

/** Posts packets to the plugin, by docs/board-packets.md, from a thread of its own. */
class PacketSender(private val context: Context) {
    private val queue = PacketQueue()
    private val thread = HandlerThread("send").apply { start() }
    private val handler = Handler(thread.looper)
    private val alarms = context.getSystemService(AlarmManager::class.java)
    private val networks = context.getSystemService(ConnectivityManager::class.java)
    private val awake = context.getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "family-health:send")
        .apply { setReferenceCounted(false) }
    private var wait = FIRST_WAIT_MS

    /** Without a network nothing is tried: this says when there is one again. */
    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) = postSoon()

        override fun onBlockedStatusChanged(network: Network, blocked: Boolean) {
            if (!blocked) postSoon()
        }
    }

    // An alarm, as a handler's time stands still while the phone sleeps
    private val tryAgain = AlarmManager.OnAlarmListener { post() }

    init {
        networks.registerDefaultNetworkCallback(networkCallback)
    }

    fun send(packet: Packet) {
        queue.push(packet)
        postSoon()
    }

    fun close() {
        networks.unregisterNetworkCallback(networkCallback)
        alarms.cancel(tryAgain)
        thread.quitSafely()
    }

    private fun postSoon() {
        if (queue.isEmpty) return
        stayAwake()
        handler.post(::post)
    }

    /** Longer than any request takes, so it lets go by itself only when something hangs. */
    private fun stayAwake() = awake.acquire(LONGEST_WAIT_MS)

    private fun post() {
        alarms.cancel(tryAgain)
        val answer = if (networks.activeNetwork == null) Status.NO_NETWORK else queue.postAll(::post)
        when {
            answer == null || queue.isEmpty -> Status.waitingFor = null
            else -> {
                Status.waitingFor = answer
                if (answer != Status.NO_NETWORK) {
                    alarms.setExact(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + wait, TAG, tryAgain, handler)
                    wait = (wait * 2).coerceAtMost(LONGEST_WAIT_MS)
                }
            }
        }
        Status.changed()
        awake.release()
    }

    /** The answer's status, or 0 when there was none. */
    private fun post(packets: List<Packet>): Int {
        stayAwake()
        val status = try {
            request(packets)
        } catch (error: IOException) {
            Log.w(TAG, "No answer: ${error.javaClass.simpleName}")
            Status.NO_ANSWER
        }
        when (status) {
            200 -> Status.sent(context)
            400, 413 -> Log.e(TAG, "Refused for good ($status): dropped ${packets.size}")
            else -> {
                Log.w(TAG, "Not taken ($status): keeping ${packets.size}, again in ${wait / 1000} s")
                return status
            }
        }
        wait = FIRST_WAIT_MS
        return status
    }

    private fun request(packets: List<Packet>): Int {
        val connection = URL("${BuildConfig.PI_ADDRESS}/x/aisroilov.health/packets").openConnection() as HttpURLConnection
        connection.connectTimeout = TIMEOUT_MS
        connection.readTimeout = TIMEOUT_MS
        // The secret goes to the configured address only, and only a plain 200 counts
        connection.instanceFollowRedirects = false
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.setRequestProperty("x-board-secret", BuildConfig.BOARD_SECRET)
        connection.outputStream.use { it.write(toJson(packets, SystemClock.elapsedRealtime()).toByteArray()) }
        val status = connection.responseCode
        // Read to its end, so that the connection stays open for a weigh-in's second packet
        (if (status < 400) connection.inputStream else connection.errorStream)?.use { it.readBytes() }
        return status
    }
}
