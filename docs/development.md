# Development

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page   # in a real browser; CHROMIUM_BIN names one it doesn't find
npm run pictures    # of every screen, to look at; `-- uz 360` for some of them, `-- readme` for the README's
```

What it does and why: [design.md](design.md). What the board and the plugin say to each other:
[board-packets.md](board-packets.md). Where the formulas come from: [body/README.md](../body/README.md).

## Folders

One a feature, its screens in its `page/`:

| Folder | Has |
| --- | --- |
| `family/` | The family as a thing of Pi: who may do what, its store, and its page, which joins the others |
| `people/` | A person, and their Pi account |
| `weigh-ins/` | A weigh-in: how it is saved, whose it is, and who is asked |
| `scale/` | The key, the board's secret and its route, what the packets say, and setting it up |
| `trend/` | The trend, its sentence and its charts |
| `agents/` | The tools of a session's agents: a file a tool, and what they answer |
| `body/` | The formulas, and the values people see |
| `ui/` | What a page is made of, where Pi has none |
| `messages/` | The texts, in each language |
| `board/` | The board's program |
| `phone/` | The Android app that does the board's job |

## Tests

A rule is tested once, where it is cheapest: as a function (`body`, `drawing`, `matching`, `messages`, `page-of`,
`reading`, `trend`, `values`), or on a real Pi without a page (`my-family`, `people`, `route-saving`, `scale`,
`weigh-ins`). `page.test.ts` has only what needs the page: a press, what moves, empties or fits, and the way from page to
page. Each case starts from a made-up family (`page-tools.ts`), and waits for what it needs, never for a time.

Whether a text is missing in a language, the types say: `npm run check`.

## Without a scale

In a Pi made for that:

```sh
mkdir -p /tmp/health-pi/plugins
rsync -a --exclude node_modules --exclude board --exclude phone --exclude .git ./ /tmp/health-pi/plugins/pi-roam-family-health
npx pi-roam --dir /tmp/health-pi --port 4848
```

Make a family there, then:

```sh
BOARD_SECRET=… node scripts/send-weigh-in.ts http://127.0.0.1:4848 62.4 [--socks]
node scripts/add-family.ts /tmp/health-pi <the family's id>    # made-up people with a history, while that Pi is stopped
```

`send-weigh-in.ts` prints the key to enter in the scale's settings.

## In your own Pi

`pi-roam plugin install .` installs your copy, and after a change `pi-roam apply` loads it into the running Pi. Use your
own Pi's `pi-roam`, not `npx pi-roam` here: a Pi refuses a plugin folder that contains that same Pi, as `node_modules`
then does.
