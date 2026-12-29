package aisroilov.health.phone

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Locale

/** Whether it listens, when it last sent something, and what is wrong. */
class MainActivity : Activity() {
    private val watcher = ::show

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        setContentView(R.layout.main)
    }

    override fun onResume() {
        super.onResume()
        Status.watch(watcher)
        ScaleService.start(this)
        show()
    }

    override fun onPause() {
        super.onPause()
        Status.unwatch(watcher)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, results: IntArray) {
        // Denied for good: Android asks no more, so only the settings are left
        if (results.firstOrNull() != PERMISSION_GRANTED && permissions.isNotEmpty() && !shouldShowRequestPermissionRationale(permissions[0])) {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
        }
    }

    private fun show() {
        val problem = problemOf(this)
        findViewById<TextView>(R.id.title).text = if (Status.listening) "Listening for the scale" else "Not listening"
        findViewById<TextView>(R.id.last_sent).text = Status.lastSent(this)
            ?.let { "Last weigh-in sent ${SimpleDateFormat("MMM d, HH:mm", Locale.ENGLISH).format(it)}" }
            ?: "No weigh-in sent yet"
        findViewById<TextView>(R.id.problem).text = problem?.text
        findViewById<Button>(R.id.fix).apply {
            visibility = if (problem?.button == null) View.GONE else View.VISIBLE
            text = problem?.button
            setOnClickListener { problem?.fix?.invoke(this@MainActivity) }
        }
    }
}
