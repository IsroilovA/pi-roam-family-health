# The board

An ESP32 near the scale. It hears the scale's Bluetooth packets and posts them to the plugin as
[board-packets.md](../docs/board-packets.md) says. It has no key and understands none of what it passes on.

Built with [ESPHome](https://esphome.io), which brings Wi-Fi, Bluetooth and updates over Wi-Fi. Our part is
`components/s400_packets`.

## Parts

- An ESP32 board, the plain kind with 4 MB of flash (`esp32dev`). Others need their own `board:` in `common.yaml`.
- A USB cable that carries data, for the first upload. Later any USB charger will do.
- A 2.4 GHz Wi-Fi network. The ESP32 has no 5 GHz.

## Set up

In this folder, with Python 3.12 or newer:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp secrets.example.yaml secrets.yaml   # then fill it in
.venv/bin/esphome run scale.yaml       # builds, uploads and shows the log; choose the USB port
```

The first build downloads the ESP32's tools and takes minutes. The upload erases what was on the board. Stand on the
scale with Mi Home closed: the log says `Heard`, then `Posted`.

`secrets.yaml` is ignored by git, but the firmware holds its values: whoever has the board or the files in `.esphome/` can
read them.

## Update over Wi-Fi

```sh
.venv/bin/esphome run scale.yaml --device miscale-board.local
```

`update_key` encrypts it. The board takes only updates made with the key it already has, so a new key goes over USB.

## Read the log

```sh
.venv/bin/esphome logs scale.yaml --device /dev/cu.usbserial-0001
```

Over USB only. It shows the scale's Bluetooth address and its encrypted packets, never the network, the Pi's address or
the secret.

| Line | Meaning |
| --- | --- |
| `Heard` | A new packet, now waiting to be posted |
| `Posted 2` | The plugin has them |
| `Not taken (401): keeping 2` | It tries again later. `0` means no answer; the line before says why. `401`: a wrong secret, or the plugin is off |
| `Refused for good (400)` | Dropped: the plugin would never take them |
| `Too many packets waiting` | 64 are kept; the oldest was dropped |
| `Took … Memory: …` | After each request. The least ever free should stay well above 30 kB |
| `Again`, `Idle` | Only with `usb.yaml`: a repeat, and the scale saying it is there |

The packets waiting are only in memory, so they are lost when the board restarts. It does so when it loses power, or by
itself after 15 minutes without Wi-Fi.

## Develop without Wi-Fi

`usb.yaml` is a second program that only prints what it hears. `usb_to_pi.py` reads that and does the posting, so a Pi
that answers only on this computer gets the packets too:

```sh
.venv/bin/esphome upload usb.yaml --device /dev/cu.usbserial-0001
.venv/bin/python usb_to_pi.py http://localhost:3141   # your Pi's address
```

It takes the secret from `BOARD_SECRET`, or else from `secrets.yaml`. Only one program can read the USB port at a time, so
close the log first.

## Tests

`test/run.sh` tests the rules that need no board. `test/emulator.py` runs the real program in
[Espressif's emulator](https://github.com/espressif/qemu/releases) with made-up packets, against a Pi that answers badly
at first. The emulator has no radio: Bluetooth and Wi-Fi can only be tried on a board.
