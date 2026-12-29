# What the board sends

The contract between the board and the plugin. Change it here first. The board passes on what an S400 measured and
understands none of it; the plugin does the rest.

The board is an ESP32 ([board/](../board/README.md)) or an Android phone ([phone/](../phone/README.md)). Both do the same.

## What it passes on

Advertisements with service data for UUID `fe95`, Xiaomi's, of

- **an S400:** the product number in bytes 2 and 3, the low one first, is `30d9`, `3bd5`, `48cf` or `4fc2`. The scale has
  one for each country it is sold in, so one more is added on the board and in the app;
- **with content:** bit `0x0040` of bytes 0 and 1. Without it the scale only says that it is there.

Each once, though the scale repeats it many times. The plugin checks none of this again.

## The request

`POST https://<the Pi's address>/x/aisroilov.health/packets`, with the board's secret in the header `x-board-secret`
and this JSON:

```json
{ "packets": [{ "address": "8C:D0:B2:F6:BE:EF", "data": "4859d53b0a…", "rssi": -60, "age": 1200 }] }
```

| Field | Meaning |
| --- | --- |
| `address` | The Bluetooth address of the sender. Decrypting needs it |
| `data` | The advertisement's service data for UUID `fe95` without the UUID, in hex, unchanged |
| `rssi` | Signal strength in dBm |
| `age` | Milliseconds since the board heard it. So the board needs no clock, and one sent late keeps its time |

At most 32 packets in a request, the oldest first.

## The answer

| Answer | The board |
| --- | --- |
| `200` | Removes the packets it sent. The plugin has them, also those it can't decrypt |
| `400`, `413` | Removes them too: they would never be taken |
| Anything else, or none | Keeps them and tries again, waiting longer each time, up to a minute |

A `401` isn't final: a hub in front of the Pi gives it too while the plugin is off or updating.

Sending a packet twice does no harm: the plugin knows a weigh-in by the scale's own time in it, and saves it once. Only one
that was deleted meanwhile would be there again.
