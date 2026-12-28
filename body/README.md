# Body formulas

`xiaomiBody` works out what the S400 would show for a height, weight, age, sex and two impedances.

They are **Xiaomi's estimates, not medical truth**: made to look like the app, not measured against a better method.
Compare a person with themselves over time, not with a doctor's figures.

## Where they come from

- [RX14](https://github.com/dckiller51/bodymiscale/issues/474) took them out of the firmware of the S400 **Pro**. They
  live on in bodymiscale's
  [`xiaomi_home.py`](https://github.com/dckiller51/bodymiscale/blob/339cb33/custom_components/bodymiscale/metrics/xiaomi_home.py).
- [xiaomi-s400-re](https://github.com/watchingdogs/xiaomi-s400-re/tree/0a5e41c), three weeks later and mostly written by
  AI, says the firmware of the plain S400 computes the same.

They aren't two independent sources: the second took RX14's model and checked the firmware against it.

## What is known

| Claim | Backed by |
| --- | --- |
| Our code does what bodymiscale's does | Run: equal in 200,000 inputs, limits and children included |
| It does what `s400_model.py` does | Run: equal except for water, below, and halves, which its Python sometimes rounds down (0.1 to 0.2) |
| The coefficients are the same everywhere | Run: RX14, bodymiscale, and the document, Python and `constants.json` of xiaomi-s400-re |
| They give the app's values | Run on 10 weighings S400 owners posted: 4 agree on everything. 3 more do once a slip in the post is allowed for (a percentage given as kg, kg given as a percentage, one digit). 3 don't; blending may be why |
| They give the app's values on our scale | Seen, not measured: one man's weighing next to Mi Home, "more or less the same", sometimes 0.1 or 0.2 apart. Not a new profile, so not the test below |
| The Pro's firmware computes this | RX14's word: over 30,000 runs of the original code. We couldn't repeat it |
| The plain S400's does | xiaomi-s400-re's word: 7 made-up people and one real record. We couldn't repeat it |

The firmware can't be downloaded without a Xiaomi login, so we never ran it.

**Water is where the sources disagree.** Water and protein share the lean mass, and protein stays between 5 and 32 %.
When it meets a limit, RX14 gives water what is left; `s400_model.py` leaves water as it was, up to 16 points higher,
and water and fat can then pass 100 %. Over 100 kg the two can differ by 0.1. We follow RX14, who ran far more cases.
Nothing public shows a plain S400 at that limit. In made-up people of ordinary build it's about one
woman in three, more of the tall ones, and almost no man. So a woman's water is the least certain value here.
The one weighing on our scale was a man's and doesn't settle it.

Body age and body score are left out: nothing proves them for this scale.

## What moves what

| Value | Goes by |
| --- | --- |
| Fat, lean mass, muscle, BMR | Sex, height and weight. 10 years change fat by about 0.2 points, 50 Ω by about 0.5 |
| Water, protein, skeletal muscle, visceral fat | Height, weight and the **gap** between the impedances. 20 Ω more at 250 kHz alone take 2 to 3 points of water |
| Bone | Height and weight, a little impedance |
| BMI, ideal weight | No impedance |

So both impedances must come from the same weighing. Water, protein and bone don't add up to the lean mass: 0.3 to 1.1 kg
remain, which the scale doesn't name.

## Compared with Mi Home

Mi Home will differ even where the formulas are right. The scale blends the impedance with the person's last one before
it computes, but sends the new one over Bluetooth, which is what we get:

| Since the last weighing | The scale uses |
| --- | --- |
| Up to 10 minutes | the old impedance |
| Up to 30 minutes | 80 % old, 20 % new |
| Longer | half and half |

It doesn't blend when body fat moved by about 6 points or more. (xiaomi-s400-re says 6 kg, but the log lines it quotes,
and those of a [Pro](https://github.com/waw555/XIAOMI-MIJIA-BODY-FAT-SCALE-S400-PRO), say body fat.) Hours or days apart,
it still blends.

### The test

The first weighing of a new profile has nothing to blend with.

1. In Mi Home, add someone who was never on this scale, with their real height, birthday and sex. The scale tells people
   apart by weight, so take someone who weighs clearly more or less than everyone already there.
2. They weigh once, barefoot, until the pulse is done.
3. Enter the same height, age and sex here and compare that one weighing.

**Every value must be equal, to the last digit.** Only that first weighing counts, and only if Mi Home put it under the
new profile by itself. If water or protein is off but fat is right, the impedances are wrong; if fat is off, check height,
age and sex first.

Without a new profile, compare fat, muscle and BMR only: blending moves them by a few tenths and a few kcal.

## Test values

`test/body-golden.json` holds made-up people. `test/body-golden.py` says how to make it again; it also repeats the
comparisons above.
