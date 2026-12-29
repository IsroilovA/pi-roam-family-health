package aisroilov.health.phone

import android.Manifest.permission.ACCESS_BACKGROUND_LOCATION
import android.Manifest.permission.ACCESS_FINE_LOCATION
import android.Manifest.permission.BLUETOOTH_SCAN
import android.Manifest.permission.POST_NOTIFICATIONS
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.location.LocationManager
import android.net.Uri
import android.os.Build.VERSION.SDK_INT
import android.os.PowerManager
import android.provider.Settings

/** What is wrong, and the button that fixes it, if one can. */
class Problem(val text: String, val button: String? = null, val fix: (Activity) -> Unit = {})

/** The permission a scan still needs. One at a time, as Android 11 asks for the background only by itself. */
fun missingPermission(context: Context): String? = when {
    SDK_INT >= 31 -> listOf(BLUETOOTH_SCAN)
    SDK_INT >= 29 -> listOf(ACCESS_FINE_LOCATION, ACCESS_BACKGROUND_LOCATION)
    else -> listOf(ACCESS_FINE_LOCATION)
}.firstOrNull { context.checkSelfPermission(it) != PERMISSION_GRANTED }

fun isBluetoothOn(context: Context): Boolean =
    context.getSystemService(BluetoothManager::class.java).adapter?.isEnabled == true

/** Before Android 12 a scan finds nothing without it. */
@Suppress("DEPRECATION")
fun isLocationOff(context: Context): Boolean = when {
    SDK_INT >= 31 -> false
    SDK_INT >= 28 -> !context.getSystemService(LocationManager::class.java).isLocationEnabled
    else -> Settings.Secure.getInt(context.contentResolver, Settings.Secure.LOCATION_MODE, 0) == 0
}

/** The first that is wrong, what keeps it from listening before the rest. */
@SuppressLint("BatteryLife")
fun problemOf(context: Context): Problem? {
    val missing = missingPermission(context)
    return when {
        missing != null -> Problem(
            when (missing) {
                BLUETOOTH_SCAN -> "To hear the scale it needs to find nearby devices."
                ACCESS_FINE_LOCATION -> "To hear the scale it needs the location permission. It doesn't look where you are."
                else -> "To hear the scale at any time, choose “Allow all the time”."
            },
            "Allow",
        ) { it.requestPermissions(if (SDK_INT >= 33) arrayOf(missing, POST_NOTIFICATIONS) else arrayOf(missing), 0) }

        !isBluetoothOn(context) -> Problem("Bluetooth is off.", "Bluetooth settings", opens(Intent(Settings.ACTION_BLUETOOTH_SETTINGS)))

        isLocationOff(context) -> Problem(
            "Location is off, and without it Android hides the scale.",
            "Location settings",
            opens(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)),
        )

        !Status.listening -> Problem("Bluetooth doesn't answer. If this stays, turn it off and on again.", "Bluetooth settings", opens(Intent(Settings.ACTION_BLUETOOTH_SETTINGS)))

        !context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName) -> Problem(
            "Android may stop it to save battery.",
            "Let it run",
            opens(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.fromParts("package", context.packageName, null))),
        )

        // It takes the permission back from an app that nobody opened for three months
        SDK_INT >= 30 && !context.packageManager.isAutoRevokeWhitelisted -> Problem(
            "Android turns off apps that nobody opens. Switch that off in its settings, under “Unused app settings” or “Permissions”.",
            "App settings",
            opens(Intent(Intent.ACTION_AUTO_REVOKE_PERMISSIONS, Uri.fromParts("package", context.packageName, null))),
        )

        else -> when (val answer = Status.waitingFor) {
            null -> null
            Status.NO_NETWORK -> Problem("No internet. A weigh-in is waiting.")
            Status.NO_ANSWER -> Problem("Your Pi doesn't answer. A weigh-in is waiting.")
            401 -> Problem("Your Pi refuses the secret, or Family Health is off there. A weigh-in is waiting.")
            else -> Problem("Your Pi isn't taking weigh-ins ($answer). One is waiting.")
        }
    }
}

private fun opens(intent: Intent): (Activity) -> Unit = { it.startActivity(intent) }
