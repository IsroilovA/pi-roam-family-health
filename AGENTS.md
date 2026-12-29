# Working on Family Health

Build it the way Pi's own plugins are built: when unsure, see how a built-in one does the same thing.

## Rules

- **KISS.** Build nothing for a later version before it is wanted.
- **`docs/design.md` has what the owner decided, and why.** Read it before changing what people see or what is saved, and
  change it with the code.
- **Texts are short and natural, as said to family.** Explain nothing obvious. No subtitle that adds nothing new and useful
  to its title. When in doubt, leave it out.
- **It is released, and the owner's family has its weigh-ins here:** they must survive every change. Whatever is saved changes
  only by a new version with a migration and a test that opens the old store (Pi's docs: `pi:data`).
- **`docs/board-packets.md` is the contract with the board.** Change it first, then `scale/`, `board/`
  and `phone/`.
- **No real key, secret, address or measurement** in git, tests, logs, pictures or a report. Test packets come from
  xiaomi-ble or are made.
- **Copy no code from openScale or ble-scale-sync:** they are under the GPL.
- **Say only what was tried.** The packets and formulas are others' findings, and passing tests don't show that a real scale
  works. What was tried is in `docs/tested.md`: add to it.

## Checking

- **`npm test` skips the page tests.** `npm run test:page` runs them, in under a minute.
- **A test is for what would hurt the family,** once, and of the cheapest kind (`docs/development.md`). Break the code and see
  it fail.
- **Tests have no network delay,** so what is `undefined` for a moment while it loads looks fine there, and on a phone the page
  empties or jumps. The page test over a slow line shows how to see it.
- **Look at a changed screen:** `npm run pictures` leaves each in `/tmp/pi-roam-shots`, at 360, 390 and 1280 px, light and
  dark, in each language. Uzbek is the widest in places, not Russian.

## Considered

Left out for a reason; don't add them unasked.

- A second scale in a family, or other health data.
- The scale's Bluetooth address as a setting: each packet brings its sender's.
- Goals, export, import, notifications, body age and body score, impedance in the matching.
- Limits or warnings by age.
- For agents: deleting somebody's weigh-in, changing people or the scale, and anyone's sex, birth date, height and impedance.
- Component tests (`*.test.tsx`): they load the plugin with its `node_modules`, where a Pi refuses the import of Secrets.
