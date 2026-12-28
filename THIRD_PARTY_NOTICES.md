# Third-party notices

This plugin contains code adapted from the projects below.

## Body formulas

`body/xiaomi.ts` and the values in `test/body-golden.json`, under the [Apache License 2.0](LICENSES/Apache-2.0.txt),
from:

- [xiaomi-s400-re](https://github.com/watchingdogs/xiaomi-s400-re/tree/0a5e41c), Copyright the xiaomi-s400-re
  contributors. Its notice: "The body-composition model in tools/s400_model.py follows the Xiaomi model
  reverse-engineered and published by RX14 under the Apache License, Version 2.0."
- [bodymiscale](https://github.com/dckiller51/bodymiscale/blob/339cb33/custom_components/bodymiscale/metrics/xiaomi_home.py),
  whose formulas are by [RX14](https://github.com/dckiller51/bodymiscale/issues/474).

Changed: rewritten in TypeScript, one function for all values, each rounded as the scale shows it.

Neither is made or approved by Xiaomi.

## Reading the scale's packets

`packets/reading/frame.ts` and `packets/reading/measurement.ts`, and the packets and keys in `test/real-packets.ts`, under
the [Apache License 2.0](LICENSES/Apache-2.0.txt), from
[xiaomi-ble](https://github.com/Bluetooth-Devices/xiaomi-ble), Copyright 2022 J. Nick Koston.

Changed: rewritten in TypeScript, for the S400 alone.
