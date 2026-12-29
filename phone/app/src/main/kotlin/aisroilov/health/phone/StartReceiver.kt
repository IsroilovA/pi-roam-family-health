package aisroilov.health.phone

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Starts it again after the phone restarted, or the app was updated. */
class StartReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = ScaleService.start(context)
}
