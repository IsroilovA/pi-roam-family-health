# Working on Family Health

Build it the way Pi's own plugins are built: when unsure, see how a built-in one does the same thing.

## Rules

- **KISS.** Don't overengineer, and build nothing for a later version before it is wanted.
- **`docs/board-packets.md` is the contract with the board.** Boards that are out there go by it: change it there first.
- **No real key, secret, address or measurement in git, tests, logs or a report.** Test packets come from xiaomi-ble or
  are made.
- **Copy no code from openScale or ble-scale-sync:** they are under the GPL.
- **A family has one scale.** Another kind of data would be a folder beside `weigh-ins/`, on `people/` and `trend/`. Build
  nothing for it before it is wanted.
- **A text is in all three languages at once** (`messages/`), each sentence whole.
- **Rules apart from screens.** What a weigh-in, a trend or a sentence is, is a pure function with a test; a `page/` only
  shows it. The screens will change with the design.
- **Save what was measured, work out the rest.** Whole numbers in the scale's own units; no body value, trend or sentence
  is ever stored.
- **Say what is proven.** The packets and formulas are others' findings. Don't write that something works with a real scale
  because the tests pass: what was tried is below.
- **Look at a changed screen** at desktop and phone width (360 too) before you call it done. `npm run test:page` leaves pictures in
  `/tmp/pi-roam-shots`.
- **Give commands a timeout** that fits them, so nothing hangs forever.

## Considered

Left out for a reason; don't add them unasked.

- The scale's Bluetooth address as a setting: each packet brings its sender's.
- Goals, export, import, notifications, tools for agents, body age and body score, impedance in the matching.
- Limits or warnings by age.
- Component tests (`*.test.tsx`): they load the plugin with its `node_modules`, where a Pi refuses the import of Secrets.

## Tested with a real scale

One scale, the board on USB, barefoot:

- Both packets of a weigh-in carry the same time of the scale, which `weigh-ins/weigh-in.ts` goes by. Whether two
  weigh-ins in a row always have different ones isn't confirmed.
- Each packet came 26 to 31 times within about a second, the second starting as the first ended. Of three weigh-ins none
  was missed.
- The body values were close to Mi Home's: `body/README.md`.

The board on Wi-Fi, with made-up packets over https, 211 requests in 15 minutes: none lost, none twice, its memory flat.
Wi-Fi and the server gone and back, an update over Wi-Fi, and a private Gangway in front of the Pi.

## Not tested yet

- Socks on a real scale. So how long to wait before "Weight only" is a guess: `people/page/person-page.tsx`.
- The saved weigh-ins, people and trends with a real family: made-up packets and people only.
- Safari, or a real phone.
- A real weigh-in over Wi-Fi.
- A Pi on a server.
