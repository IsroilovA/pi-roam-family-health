# What was tried

## With a real scale

The board on USB, one person, barefoot:

- Three weigh-ins, and none was missed. Each packet came 26 to 31 times within about a second, the second packet starting as
  the first ended.
- Both packets of a weigh-in carry the same time of the scale, by which the plugin puts them together. Whether two weigh-ins
  in a row always have different ones isn't confirmed.
- The body values were close to Mi Home's: [body/README.md](../body/README.md).

## With made-up packets

The board on Wi-Fi:

- 211 requests over https in 15 minutes: none lost, none twice, the board's memory flat.
- Wi-Fi and the server gone and back, an update over Wi-Fi, and a private Gangway in front of the Pi.

The pages, in Chromium: with made-up people, on a desktop and at a phone's size, in all three languages.

The agents' tools: in sessions of a throwaway Pi, with a scripted model.

## Not yet

- The agents' tools with a real model: whether it finds who asks, and never guesses whose a weigh-in is.
- Socks on a real scale. So how long to wait before "Weight only" is a guess: `family/page/person-page.tsx`.
- A real weigh-in over Wi-Fi.
- A real family, over time.
- Safari, or a real phone.
- A Pi on a server.
- New batteries. Others report that the scale's clock has to be set again then, by opening Xiaomi Home near it.
