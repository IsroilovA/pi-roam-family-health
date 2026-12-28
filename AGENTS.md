# Working on Mi Scale

Build it the way Pi's own plugins are built: when unsure, see how a built-in one does the same thing.

## Rules

- **KISS.** Don't overengineer, and build nothing for a later version before it is wanted.
- **`docs/board-packets.md` is the contract with the board.** Boards that are out there go by it: change it there first.
- **No real key, secret, address or measurement in git, tests, logs or a report.** Test packets come from xiaomi-ble or
  are made.
- **Copy no code from openScale or ble-scale-sync:** they are under the GPL.
- **Say what is proven.** The packets and formulas are others' findings. Don't write that something works with a real scale
  because the tests pass.
- **Look at a changed screen** at desktop and phone width before you call it done. `npm run test:page` leaves pictures in
  `/tmp/pi-roam-shots`.
- **Give commands a timeout** that fits them, so nothing hangs forever.

## Considered

Left out for a reason; don't add them unasked.

- The scale's Bluetooth address as a setting: each packet brings its sender's.
- Component tests (`*.test.tsx`): they load the plugin with its `node_modules`, where a Pi refuses the import of Secrets.
- Saved weigh-ins, people, trends: a later version.

## Not tested yet

A real scale and board. Above all: whether both packets of a weigh-in carry the same time, which
`scale/reading/weigh-in.ts` goes by, and how often the scale repeats itself.
