# The phone

An Android app that does the [board](../board/README.md)'s job: on a phone that is always near the scale, it hears the
scale's Bluetooth packets and posts them to the plugin as [board-packets.md](../docs/board-packets.md) says. Android 8 or
newer.

## Build

In this folder:

```sh
cp secrets.example.yaml secrets.yaml   # then fill it in
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ANDROID_HOME=~/Library/Android/sdk ./gradlew assembleRelease
```

The app is then `app/build/outputs/apk/release/app-release.apk`.

**It holds the secret:** whoever has the file or the phone can read it. So don't pass it on.

It is signed with this computer's debug key, `~/.android/debug.keystore`. A later build made here installs over it. One
made elsewhere doesn't: remove the app first.

## Install

Open the file on the phone and allow installing from there. Or by USB: `adb install -r app-release.apk`.

Then open Family Health and press the button until none is left. It says what is missing. After that it runs by itself,
also after a restart.

## So that it stays on

The app asks for what Android itself has. Some makers stop apps on top of that, and only you can switch it off:

- **Xiaomi, Redmi, Poco:** in the app's settings, **Autostart** on and **Battery saver** at **No restrictions**.
- **Samsung:** Settings, Battery, Background usage limits, **Never sleeping apps**: add it.
- **Huawei, Honor:** Settings, Battery, App launch: **Manage manually**, with all three on.
- **Oppo, Realme, OnePlus, Vivo:** in the app's battery settings, allow background activity and auto-launch.

The names differ by version; [dontkillmyapp.com](https://dontkillmyapp.com) has more. Don't use **Force stop**: after it
nothing starts until you open the app.

## Battery

From Android 13 on it listens a quarter of the time, before that all the time: there the phone is better on a charger. The
Bluetooth chip looks for the scale by itself, so the phone sleeps until someone steps on, if its chip can do that.

Xiaomi's Android 13 and newer stops every app's scan while the screen is off. There the Bluetooth chip collects by itself, and
the app asks it twice a second. That keeps the phone awake, so it belongs on a charger.

## Log

`adb logcat -s ScaleService PacketSender`. It never shows an address, a packet or the secret.

What waits to be sent is only in memory, so it is lost when the phone restarts.

## Tests

`./gradlew test` tests the rules that need no phone.
