# Scale: the design and why

Alisher approved this design before it was built. Where it and the code differ later, the code wins.

Its clickable preview is `.design/preview.html`, only on the machine it was made on: git leaves `.design/` out. People and numbers in it are made up; the body values come from `body/xiaomi.ts`. It uses Pi's real rows, sheets, tokens and font.

## What the first two seconds say

What I weigh, and which way it is going. So every screen starts with the measured weight, large, and one short sentence about the trend.

## The trend

- **Two layers.** The line is an average (Gaussian, 7 days wide; 6 for a month, 16 for a year or all). The weigh-ins are faint dots around it.
- **The change is the trend's**, never today against yesterday. The large number stays what the scale said.
- **Three months to start with**, on Family and on a person: longer if those hold fewer than three weigh-ins. A chart begins where the history begins.
- **Small changes look small.** A weight chart's height is at least 3 kg; every other value has its own least height.
- **A gap over six weeks ends a trend.** A dotted line crosses it, and the change only counts from the return.

The sentence, first match:

| When | Said |
| --- | --- |
| one weigh-in | First weigh-in |
| the last is over six weeks old | It's been a while |
| under a week since a gap | Back after 5 months |
| under a week of history | 2 weigh-ins so far |
| trend moved under 0.3 kg | Steady for 3 months |
| otherwise | Down 2.4 kg in 3 months |

## Tone

- No green or red: up and down are words. Nobody told the scale what they want.
- Each person has a color (Elanor's message sender colors, without its red). It says who, never how.
- Warm words only where there is a reason: a first weigh-in, coming back.

## Screens

1. **Family.** A row each, always in the same order: name and sentence, trend, weight and when. Add a person and Settings below.
2. **Someone steps on.** A card in their color at the top, for ten minutes, instead of their row: weight at once, then fat, muscle and water when the second packet is there. No second packet after a few seconds: "Weight only this time". "Not Nora?" gives it to someone else, as a match within 3 kg can be wrong.
3. **Whose is this?** The same place, neutral. People as buttons, nearest last weight first. One tap, no confirm; the card becomes theirs, and "Not …?" is the way back. Someone new adds a person and gives it to them. Nobody's deletes it, after asking. Several waiting: newest first, "2 more after this".
4. **A person.** Weight and chart; touching the chart reads one weigh-in. One range for the whole page. Then what the body is made of, body values, weigh-ins. On desktop body values stand on the right.
5. **A weigh-in.** A sheet: whose, delete, its values. The weight can't be typed over: a wrong one is deleted.
6. **Settings.** People first, then key and secret as now, and the packets' Details, moved here from the page.

## 14 values without a wall

- **One bar** shows muscle, fat and bone, which add up to the weight.
- **A share and its mass are one row:** "29.8% · 18.6 kg". With pulse that makes 12 rows.
- **Four show:** fat, muscle, water, visceral fat. The others unfold.
- **Each row has its small trend.** Pressed, the full chart opens under it with one line on what the value is.
- Ideal weight comes last and has no trend: it follows from height alone.

## To build it

- Save what was measured (time, weight, pulse, both impedances, whose) and work the body values out when reading, with the age on that day. Correcting a height then corrects the past.
- Trend, sentence and matching are pure functions, easy to test.
- One SVG chart, small and large. Elanor's Input takes no date, so the birth date is a plain date field in Pi's row style.
- The person on screen goes in the view's piece of the address, so Back works.

## Not proven

- Seen in Chromium only, at 390 and 1280 px, light and dark. Not in Safari or on a real phone.
- How long to wait before "Weight only": socks were never tried on the real scale.
