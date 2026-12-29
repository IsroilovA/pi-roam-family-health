# What was tried

## With a real scale

The board on USB, one person, barefoot:

- Three weigh-ins, and none was missed. Each packet came 26 to 31 times within about a second, the second packet starting as
  the first ended.
- Both packets of a weigh-in carry the same time of the scale, by which the plugin puts them together. Whether two weigh-ins
  in a row always have different ones isn't confirmed.
- The body values were close to Mi Home's: [body/README.md](../body/README.md).

On December 29, on the family's Pi on a server, through Gangway, the board on Wi-Fi: weigh-ins barefoot and in socks arrive
and show as they should. The agents' tools worked with a real model.

## With made-up packets

The board on Wi-Fi:

- 211 requests over https in 15 minutes: none lost, none twice, the board's memory flat.
- Wi-Fi and the server gone and back, an update over Wi-Fi, and a private Gangway in front of the Pi.

The pages, in Chromium: with made-up people, on a desktop and at a phone's size, in all three languages.

The agents' tools: in sessions of a throwaway Pi, with a scripted model.

## Not yet

- An update of the plugin over a store with data.
- A real family, over time.
- Safari, or a real phone.
- New batteries. Others report that the scale's clock has to be set again then, by opening Xiaomi Home near it.
