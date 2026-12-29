# Family Health

Everyone's weight and where it is going, from the family's Xiaomi S400 scale, in [Pi Roam](https://pi.dev/roam).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/me-and-family-dark.webp">
  <img src="docs/images/me-and-family-light.webp" width="640" alt="Two pages on a phone. Me: 62.7 kg, down 2.1 kg in 3 months, BMI 22.2, with the trend's line. Family: a card for each of four people.">
</picture>

- **It opens on you:** your weight, and one sentence about the trend. The family is one press away.
- **Step on, and it's there,** on the page of whoever weighed about that much last. When it could be several people, it asks.
- **The trend counts, not the day.** Its line evens out the daily ups and downs.
- **Fat, muscle, water and nine more values,** if you step on barefoot.
- **Ask Pi,** in the family's project: how is my weight going, draw me this year, that weigh-in was Leo's.
- **In English, Russian and Uzbek,** as your Pi is set.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/step-on-dark.webp">
  <img src="docs/images/step-on-light.webp" width="640" alt="A new weigh-in on a phone. First it asks: 60.6 kg, whose is it? Then it is on the person's page, with BMI, fat, muscle and water.">
</picture>

> **Early version.** One family uses it so far. [What was tried](docs/tested.md), and what wasn't.

## What you need

- The scale: Xiaomi Body Composition Scale S400, model MJTZC01YM.
- An [ESP32 board](board/README.md) near it, which hears the scale by Bluetooth and passes that on to your Pi. Or an
  [Android phone](phone/README.md) that is always there.
- A 2.4 GHz Wi-Fi network for the board, and an address of your Pi that it can reach without signing in.

## Install

```sh
pi-roam plugin install git:github.com/IsroilovA/pi-roam-family-health
```

Or use **Add plugin** on your Pi's Plugins page.

## Set it up

In a project of the family's own, choose **New…**, **Family Health**, and press **Start**. It leads you through:

1. **The board:** [how to make one](board/README.md).
2. **The scale's key.** Add the scale to the Xiaomi Home app, then read the key from your account with
   [Xiaomi Cloud Tokens Extractor](https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor).
3. **The board's secret,** which goes onto the board with your Pi's address.
4. **The first signal,** once someone steps on.

Then say who you are, and add the others on Family.

The scale's time zone comes from your browser, and can be changed below the steps. Pi's agents go by it; the pages show times
where you are.

After changing the scale's batteries, open Xiaomi Home near it once: until then weigh-ins may not arrive. We have that from
others and haven't tried it.

## Who sees and does what

Everyone you let in on the family sees everyone's weigh-ins. It is on their Pi's home as **Health**, also if they may open
nothing else.

- A **Viewer** only looks.
- A **Participant** also says whose a weigh-in is, deletes one, and adds and changes people.
- An **Admin** also removes people with all their weigh-ins, and sets up the scale.

**Pi's agents,** in every session of the family's project, read everyone's weigh-ins and body values, and work them out
for a guest. When you tell them, they say whose a weigh-in is, or delete one that is nobody's. They can't delete or change
anything else, and elsewhere they get nothing of the family. To switch that off,
open **Agent tools** in the project's Settings, or in Pi's own for everywhere, and then **Family Health**.

## Privacy

Weigh-ins stay in your Pi, with each person's name, sex, birth date and height. The scale's key is encrypted there, and
nobody can read it back. The board doesn't have it, so it can't read what it passes on.

What an agent reads goes to the maker of the model it uses: weights, body values, names and times, once someone asks about
them. The family's sex, birth dates and heights are never given to it, though some body values, such as BMI, follow from
them. A guest's are what you tell it, and aren't saved with the family.

The body values are Xiaomi's estimates, not medical ones: [where they come from](body/README.md).

## Thanks

To the people of [xiaomi-ble](https://github.com/Bluetooth-Devices/xiaomi-ble), who worked out how to read the scale's
packets, and to RX14, who found the formulas. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Under the [MIT license](LICENSE). Unofficial: not made by Xiaomi or Earendil.

To work on it: [docs/development.md](docs/development.md).
