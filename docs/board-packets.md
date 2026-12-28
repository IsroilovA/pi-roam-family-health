# What the board sends

The contract between the board and the plugin. Change it here first. The board passes on what it hears and understands
none of it; the plugin does the rest.

## The request

`POST https://<the Pi's address>/x/aisroilov.miscale/packets`, with the board's secret in the header `x-board-secret`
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

Sending a packet twice does no harm: the plugin knows it by `address` and `data`.
