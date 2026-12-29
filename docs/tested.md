# What was tried

## With a real scale

The board on USB, one person, barefoot:

- Three weigh-ins, and none was missed. Each packet came 26 to 31 times within about a second, the second packet starting as
  the first ended.
- Both packets of a weigh-in carry the same time of the scale, by which the plugin puts them together. Whether two weigh-ins
  in a row always have different ones isn't confirmed.
- The body values were close to Mi Home's: [body/README.md](../body/README.md).

On December 29, on the family's Pi on a server, through Gangway, the board on Wi-Fi: weigh-ins barefoot and in socks arrive
and show as they should. The agents' tools worked with a real model.

The Android app on a Redmi Note 11 (Android 13, HyperOS 1), weigh-ins barefoot, the first two with its screen off:

- The first came with one packet of two, as the chip listened only every 3 seconds. The Pi was offline, so it waited on the
  phone for some minutes and then came with the right time.
- After that was changed, both packets of the second came, 1.5 seconds apart, and were taken at once.
- Then the app was changed to ask the chip every 5 seconds, not twice a second. Both packets of a third came in one go.
- Version 7, 20 minutes after a restart with the screen off: both packets came and were taken at once. Asking the chip keeps
  the phone awake for about 45 ms every 5 seconds.
- The app starts by itself after a restart of the phone, and listens again after Bluetooth was off.

## With made-up packets

The board on Wi-Fi:

- 211 requests over https in 15 minutes: none lost, none twice, the board's memory flat.
- Wi-Fi and the server gone and back, an update over Wi-Fi, and a private Gangway in front of the Pi.

The Android app, its release build in emulators, which have no real radio:

- On Android 16, with a made-up scale on the emulator's virtual Bluetooth: each packet arrived once, all four product
  numbers, and nothing of an idle scale reached the app. So too with the screen off in Doze, right after an update of the
  app, after a crash, after the scan began anew at 9 minutes, and after a restart while the phone was still locked.
- The server answering 503 and the network gone: the packets waited and came with the right age. Bluetooth off and on.
- Version 7, on Android 16: the same with the server at 503, the network and Bluetooth gone and back, a crash, a restart,
  Doze, and the scan beginning anew after 4 minutes. That emulator's chip can't collect, so of that only the timing, with
  a changed build: asking every 5 seconds, beginning anew, and trying again a minute after a made-up refusal in Doze.
- On Android 11 and 8 only the permissions, the screen and the service. Those emulators' Bluetooth hears nothing.

The pages, in Chromium: with made-up people, on a desktop and at a phone's size, in all three languages.

The agents' tools: in sessions of a throwaway Pi, with a scripted model.

## Not yet

- The Android app: what it takes of the battery, days in a row, and phones other than the one above.
- An update of the plugin over a store with data.
- A real family, over time.
- Safari, or a real phone.
- New batteries. Others report that the scale's clock has to be set again then, by opening Xiaomi Home near it.
