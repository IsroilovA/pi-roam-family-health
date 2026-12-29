# Family Health

> **Early version.** Reading the scale works with one real scale and the board on USB, barefoot. The board on Wi-Fi was tried
> with made-up packets. Socks on a real scale haven't been, and the family's pages have only seen made-up people.

A plugin for [Pi Roam](https://pi.dev/roam) that keeps what a family's scale measures, a Xiaomi Body Composition Scale S400
(MJTZC01YM): what everyone weighs, which way it is going, and the body values Xiaomi estimates.

- **It opens on you.** Your weight, large, and one sentence about where it is going. The family is one tab away.
- **Step on, and it shows on the page at once**, for whoever weighed about that much last. Where it could be nobody or
  several people, it asks whose it is.
- **The trend counts, not the day.** Each person has a line that evens out daily ups and downs, and one sentence:
  "Down 2.4 kg in 3 months".
- **Fat, muscle, water and nine more values**, each with its own trend.
- **In English, Russian and Uzbek**, as your Pi is set.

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

1. In a project of the family's own, **New…**, **Family Health**.
2. Open it and press **Start**. It leads through the rest:
   - the [board](board/) near the scale, and how to make one;
   - the scale's **key**, the 32 characters called bind key or BLE key. The scale gets it when you add it to the Xiaomi
     Home app; [Xiaomi Cloud Tokens Extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor) reads it
     from your account. Adding the scale to the app again gives it a new one;
   - **Make secret**, which goes to the board with your Pi's address. It is shown only once;
   - whether the board is heard. **Latest packets** shows each packet and why one can't be read.
3. Say who you are, and add everyone else on the Family tab. Whoever has a Pi account opens the app on their own page.
4. Step on, barefoot. While someone was never weighed it may ask whose weigh-in it is; after that it knows, while nobody
   else weighs about the same.

The board needs an address of your Pi that it can reach without signing in. The plugin's route is open to everyone, and
takes nothing without the secret.

## Who sees and does what

Everyone let in on the family sees everyone's weigh-ins.

| Role | May |
| --- | --- |
| Viewer | See everything |
| Participant | Also say whose a weigh-in is, delete one, and add, change or remove people and their accounts |
| Admin | Also enter the key, make the board's secret and see the packets |

Pi's agents get no access.

## Privacy

- **Saved in your Pi:** each weigh-in as the scale measured it, and people's name, sex, birth date and height. Body values
  and trends are worked out when they are shown.
- **The key** is encrypted in Pi's vault. Nobody can read it back, only replace it.
- **The board's secret** is kept as a hash.
- **What the board heard** is only in memory: the last packets, until Pi restarts.

The body values are Xiaomi's estimates, not medical values. Where they come from: [body/README.md](body/README.md).

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page   # in a real browser; CHROMIUM_BIN names one it doesn't find
```

One folder a feature, its screens in its `page/`:

| Folder | Has |
| --- | --- |
| `family/` | The family as a thing of Pi: who may do what, its store, and its page, which joins the others |
| `people/` | A person, and their Pi account |
| `weigh-ins/` | A weigh-in: how it is saved, whose it is, and who is asked |
| `scale/` | The key, the board's secret and its route, what the packets say, and setting it up |
| `trend/` | The trend, its sentence and its charts |
| `body/` | The formulas, and the values people see |
| `ui/` | What a page is made of, where Pi has none |
| `messages/` | The texts, in each language |
| `board/` | The board's program |

To try it without a scale, in a Pi made for that:

```sh
mkdir -p /tmp/health-pi/plugins
rsync -a --exclude node_modules --exclude board --exclude .git ./ /tmp/health-pi/plugins/pi-roam-family-health
npx pi-roam --dir /tmp/health-pi --port 4848
BOARD_SECRET=… node scripts/send-weigh-in.ts http://127.0.0.1:4848 62.4 [--socks]
node scripts/add-family.ts /tmp/health-pi <the family's id>    # a made-up family with a history, while that Pi is stopped
```

`send-weigh-in.ts` prints the key to enter in the scale's settings.

`pi-roam plugin install .` installs your copy, and after a change `pi-roam apply` loads it into the running Pi. Use your
own Pi's `pi-roam`, not `npx pi-roam` here: a Pi refuses a plugin folder that contains that same Pi, as `node_modules`
then does.

## Thanks

To the people of [xiaomi-ble](https://github.com/Bluetooth-Devices/xiaomi-ble), who worked out how the scale's packets
are read, and to those named in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
