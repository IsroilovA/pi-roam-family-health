# Family Health: the design and why

Where this and the code differ, the code wins. Alisher decided what is in it, after trying it.

What people make is a **family**. The scale is one thing it has: a key, a board and its secret.

## The first two seconds

What I weigh, and which way it is going. So the app opens on the reader's own page, with their last weight as large as the
screen allows and one short sentence about the trend.

## Getting there

**Health is an app of Pi,** so that whoever is let in on the family alone, by its own Share, finds it on their home. For
them it is all there is to see, so nothing stands around it but Pi's bar, whose mark leads back home.

- It opens on the reader's family: the first one made of those they may open. That is the page's address then, so a reload,
  Back and a link find it. Back from there leaves the app.
- The server finds that family. Pi lets a page list what is below Pi only for those with a role at Pi itself.
- Whoever isn't let in on any reads one short line. It is asked anew each time the app opens. Another place in it is Pi's own
  "can't show".
- **The tile** is for those with a role at Pi, whose home shows tiles and not apps, so nobody has two. It opens the same app,
  and is there only for those with a family.
- From a project in Coding the family opens in Coding, beside its sidebar.

## Me and Family

- **Me** is the person connected to the reader's Pi account. The app opens here.
- **Family** is everyone.

A **switch** on top goes between the two: a pill with the reader's face beside "Me", the chosen side filled, and a dot on
Family while a weigh-in waits. It is in the same place on both, as is the question below it; only what follows changes. On a
family member's page the way back stands there, with their face and name.

Whoever has no person yet is asked "Which one is you?" once: one of those without an account, someone new, or nobody here.
After "nobody here" the app opens on Family. A Viewer can't answer, so has only Family.

## A person's page

The same page for everyone, on Me and from Family. From Family it has no question and no hint.

1. **The weight card** fills the top, with nothing in it but the weight: the person's color, the last weight, when, the
   sentence, the BMI, and the trend's line across the whole width as part of the picture, without axes. The mouse, the arrow
   keys or a finger moving sideways read one weigh-in off the line; scrolling reads nothing, nor does the rest of the card.
   - *The BMI is a ruler:* its four ranges, a dot, and what they weigh at this height, as kg say more than an index. It
     moves with the weight, and names the range beside the number. It has the person's color alone, as the whole family sees
     it. All four are under Body values, behind a press. The ranges are the WHO's, for everyone.
   - *Calm* most of the time: a tint of the color. A weigh-in of weeks ago says so.
   - *Alive* for ten minutes after they step on: the full color. The number counts up from the weight before, the dot with it, the line draws
     itself to today, then fat, muscle and water appear. The weight is readable from the first moment, and with reduced
     motion nothing moves.
2. **One range for the whole page:** month, three months, year, all.
3. **The body values:** one bar of muscle, fat and bone, then four values and the rest folded. Each has a small trend and
   opens on its chart. The BMI needs no bare feet: after a weigh-in in socks it stands above the values of the last barefoot
   one, or alone.
4. **The weigh-ins** in the range, the latest first.

The pencil, in the weight card, changes their color, their details and their Pi account. An Admin can also remove them
there.

**Barefoot** is said only where it helps, and only on Me: before the first weigh-in with body values, and after one in socks.

## Family

A card for each person: color, face, name, weight, small trend, sentence. The reader's own is first, marked "You", and leads
to Me. The last card has a dashed outline and a round +: "Add someone".

**Adding someone** starts with the faces of those who may open the family and aren't added yet, "Someone without an account"
last; with nobody left to choose it starts one step further. Then their name if they have no account, sex, birth date and
height, picked by turning, and their color: a free one, or any of the eight. It ends on their new page.

## People and Pi accounts

- A person is connected to a Pi account or is just a name, such as a child.
- The connection can be made, changed and undone at any time, behind the pencil: "None", or any account that may open the
  family. The history and the details stay, and Me follows at once.
- One account is at most one person of a family. Choosing one that another person here has asks first, "Move the account to
  Alisher? It's Leo's now.", and then moves it at once. Two who change it at once don't undo each other: the
  second is told and asked anew.
- A connected person's name is their account's and isn't copied. The name they had here is kept for the day the account is
  gone from Pi, or disconnected. Pi has no pictures of people, so a face is an initial in the person's color.
- Only those who may open the family are offered. Whoever loses access stays a person, with their history.

## A weigh-in arrives

- **It could be** whoever last weighed within 3 kg, and whoever has no weigh-in yet, as they could be anyone.
- **It is given by itself** if that is one person who has weighed before, or the only person the family has. Else it asks: the
  first of someone new could be a guest's.
- **"Whose is it?"** is asked of those it could be. It is a card of its own above the weight card on their Me, in no one's
  color: "It's me", "It's Leo" for the others likely, "Someone else". Nobody else's Me shows it. Family shows it to
  everyone, in the same place, with a dot on the switch.
- **"Someone else"** opens everyone, nearest weight first, then "Someone new", and Delete last, in red, asking once. The
  same picker opens from the name in a weigh-in's window. What is opened stays, with what was entered, whatever comes in
  meanwhile.
- **The first answer counts for all.** Unanswered it stays, saved and in nobody's trend, until someone answers or deletes
  it. One card at a time, the newest first, with how many follow. It is always the same: the weight and when, the question,
  and the answers. A press anywhere else on it opens its window. Answered it folds up, and what is below moves up with it.
  A new one takes no press for its first half second, nor one with other answers: a press only says what was seen.
- **Someone else steps on:** for a minute a chip at the right of the switch has their face and weight, and leads to them. Of
  one that is nobody's and not asked about on the page it has the weight alone, and leads to Family. Nothing else moves.

**A weigh-in's window:** face and color, weight and date. The name changes whose it is. Then the bar, the values it doesn't
have in two columns, and Delete last, in red, asking once. The weight can't be changed: a wrong one is deleted.

**A guest's:** the same window opens from the question's card, with weight, pulse and time. "See body values" asks sex, age and
height and shows them right there, in no one's color; none of that is saved. Then Delete, or "Keep as someone new", which
takes over what was entered.

## The trend

- **Two layers.** The line is an average (Gaussian, 7 days wide; 6 for a month, 16 for a year or all). The weigh-ins are
  faint dots around it.
- **The change is the trend's,** never today against yesterday. The large number stays what the scale said.
- **Three months to start with,** longer where those don't hold the newest three weigh-ins.
- **Small changes look small.** A weight chart's height is at least 3 kg; every other value has its own least height.
- **A gap over six weeks ends a trend.** A dotted line crosses it, also where it began before the range, and the change only
  counts from the return.
- **A history of days** stands at the start of its picture, with a dotted line to what is still to come.
- A change of a percentage is said in points.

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
- Each person has a color, one of eight that differ, none of them red. They choose it; two may have the same. It says who,
  never how.
- Warm words only where there is a reason: a first weigh-in, coming back.
- English, Russian and Uzbek in Latin script, as said to family, with вы and siz. The language is Pi's own setting. A sentence
  is written whole in each language, never put together from pieces.

## Who may do what

A Viewer sees everyone. A Participant also corrects weigh-ins and people. An Admin also sets up the scale, and
removes a person, as all their weigh-ins go with them for good. The ticks in `family/family.ts` say it exactly.

The server gives the key's and the board's state and the packets to nobody but Admins. Whoever else opens a family without a
scale reads that an Admin can set it up.

## What agents may do

A session's agents can say how someone's weight is going, draw it, tell a guest their body values, and
pass on whose a weigh-in is or that it can go. The people of the family are who asks them.

- **Only where the family is:** in every session at or below its place, a Private one too. Elsewhere they have no tools for
  it and no line about it. Where two families are in reach, it is the nearer one.
- **Five tools:** everyone at a glance, one person's history, a guest's body values, whose a weigh-in is, and deleting one. The numbers and the sentence are the
  page's, by the same code. A history is each weigh-in or the averages of weeks or months, at most 100 rows.
- **A weigh-in is given only on a person's word,** never on the agent's own guess. The server can't tell the two apart: the
  tool says so to the agent. As on the page the first answer counts, and any can be corrected.
- **A guest's body values** are the app's: sex, age and height are asked for and none of it is saved.
- **Deleted is only what is nobody's,** on a person's word too. Somebody's is deleted in the app, where people see what goes.
  If someone answers whose it is at that moment, their answer stands.
- **Never for agents,** also not for one made Admin: deleting somebody's weigh-in, adding or changing people, accounts, the key, the board and its
  packets. They aren't told anyone's sex, birth date, height or impedance: the values are worked out on the server. An Admin of the
  family's place can still remove the family as a whole with Pi's own tools, and that goes for an agent made one.
- **Switched off** in Pi's own "Agent tools", one switch a tool, for all of Pi or a place. The app has no setting for it. They
  are on from the start, as help that must be looked for first is none.
- **Days and times** are in the family's time zone, with the offset, and so is someone's age on a day.
- **Told only what they can't know:** no rules of conduct, as a good model needs none.

The server decides at each call, by the tick `use` in `family/family.ts`.

## Setting it up

A family whose scale isn't set up leads its Admin to the settings, which go step by step: what the board is, where the key comes
from, the secret and where to put it, and whether the board is heard. A step that is done says no more what to do. The scale
is ready once it was heard and the key fits; from there it goes back to the family. The family's page has no other way to
the settings: Coding's sidebar has them.

**The time zone** is the family's, as its scale stands in one place, while the server may stand anywhere. It comes from the
Admin's browser with the first key, before which no weigh-in is saved, and is UTC until then. A later key doesn't change it:
its Admin may be on a journey. The settings have it as one row, with what people call it. Only what the server works out
goes by it; the page shows times where its reader is, as all of Pi does.

After new batteries the scale's clock has to be set again, by opening Xiaomi Home near it: until then its weigh-ins may not
arrive. Others report that; it isn't tried. The last step says so while nothing is heard.

A key stops fitting when the scale is added to Mi Home anew. Its Admins are told at the first packet it doesn't open. A scale
next door is no reason to warn while the key opens the latest packet of one's own.

## What is saved

What was measured (time, weight, pulse, both impedances, whose) and who people are. Body values, trends, sentences and who
is asked are worked out when read, with the age on that day. A corrected height corrects the past.

A weigh-in has an id of its own. The time the scale gives it says one thing only: whether a packet belongs to a weigh-in
that is saved already.

A weigh-in that came before the key was right isn't saved later: it might be one that was deleted.

## Not now

Cheering on a weigh-in, notifications, heights with dates, a language setting of our own, goals, export, impedance
in the matching.
