# Mi Scale

> **Early version.** It works with one real scale and the board on USB, barefoot. Socks on a real scale, the board on
> Wi-Fi and a Pi away from home haven't been tried yet.

A plugin for [Pi Roam](https://pi.dev/roam) that shows what a Xiaomi Body Composition Scale S400 (MJTZC01YM) measures,
live: weight, pulse, both impedances, and the body values Xiaomi estimates from them. Nothing it measures is saved.

It is unofficial and not made by Xiaomi or Earendil.

## How it works

The scale sends what it measures by Bluetooth, encrypted. A small [ESP32 board](board/) near it hears that and posts it to
your Pi, where the plugin decrypts it. The board knows no key. What the two say to each other is in
[docs/board-packets.md](docs/board-packets.md).

## Install

```sh
pi-roam plugin install git:github.com/IsroilovA/pi-roam-miscale
```

Or use **Add plugin** on your Pi's Plugins page.

## Set it up

1. In a project, **+ New**, **Scale**.
2. Open its settings and enter its **key**, the 32 characters called bind key or BLE key. The scale gets it when you add
   it to the Xiaomi Home app;
   [Xiaomi Cloud Tokens Extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor) reads it from your
   account. Adding the scale to the app again gives it a new one.
3. **Make secret**, and copy it to the [board](board/), with your Pi's address. It is shown only once.
4. Open the scale and step on it, barefoot. For the body values, enter height, age and sex.

If nothing comes in, **Last heard** in the settings says whether the board reaches your Pi. **Details**, below the
values, shows each packet and why one can't be read.

The board needs an address of your Pi that it can reach without signing in. The plugin's route is open to everyone, and
takes nothing without the secret.

## Privacy

- **The key** is encrypted in Pi's vault. Nobody can read it back, only replace it.
- **The board's secret** is kept as a hash.
- **Measurements** are only in memory: the last packets, until Pi restarts. Everyone who may see the scale sees them.
- **Height, age and sex** stay in your browser.

The body values are Xiaomi's estimates, not medical values. Where they come from: [body/README.md](body/README.md).

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page   # in a real browser; CHROMIUM_BIN names one it doesn't find
```

`scale/` has the scale: `reading/` works out what packets say, `page/` is what people see. `body/` has the formulas,
`board/` the board.

`BOARD_SECRET=… node scripts/send-weigh-in.ts http://127.0.0.1:<port>` weighs someone who isn't there, for trying the page
without a scale. It prints the key to enter.

`pi-roam plugin install .` installs your copy, and after a change `pi-roam apply` loads it into the running Pi. Use your
own Pi's `pi-roam`, not `npx pi-roam` here: a Pi refuses a plugin folder that contains that same Pi, as `node_modules`
then does.

## Thanks

To the people of [xiaomi-ble](https://github.com/Bluetooth-Devices/xiaomi-ble), who worked out how the scale's packets
are read, and to those named in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
