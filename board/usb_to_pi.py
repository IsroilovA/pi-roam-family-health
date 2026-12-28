"""Does the board's posting for it, for development: reads what the board prints over USB and posts the packets to a Pi,
by docs/board-packets.md. So a Pi that only answers on this computer gets them too.

    .venv/bin/python usb_to_pi.py http://localhost:3141

The secret comes from the environment (BOARD_SECRET) or else from secrets.yaml.
"""

import argparse
from collections import deque
from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
import threading
import time
from urllib import error, request

import serial
from serial.tools import list_ports
import yaml

PACKETS_PATH = "/x/aisroilov.miscale/packets"
MAX_PACKETS = 32
CAPACITY = 64
TIMEOUT = 10
LONGEST_WAIT = 60

HEARD = re.compile(r"Heard ((?:[0-9A-F]{2}:){5}[0-9A-F]{2}) ([0-9a-f]+) (-?\d+) dBm")


@dataclass(frozen=True)
class Packet:
    address: str
    data: str
    rssi: int
    heard_at: float

    def to_json(self) -> dict:
        age = round((time.monotonic() - self.heard_at) * 1000)
        return {"address": self.address, "data": self.data, "rssi": self.rssi, "age": age}


def read_packet(line: str) -> Packet | None:
    if not (heard := HEARD.search(line)):
        return None
    address, data, rssi = heard.groups()
    return Packet(address, data, int(rssi), time.monotonic())


class NoRedirect(request.HTTPRedirectHandler):
    """The secret goes to the given address only."""

    def redirect_request(self, *_):
        return None


def post(url: str, secret: str, packets: list[Packet]) -> int:
    """The answer's status, or 0 when there was none."""
    body = json.dumps({"packets": [packet.to_json() for packet in packets]}).encode()
    headers = {"Content-Type": "application/json", "x-board-secret": secret}
    try:
        with request.build_opener(NoRedirect).open(request.Request(url, body, headers), timeout=TIMEOUT) as answer:
            return answer.status
    except error.HTTPError as answer:
        return answer.code
    except OSError:
        return 0


def send(url: str, secret: str, waiting: deque[Packet], heard: threading.Event) -> None:
    wait = 1
    while True:
        heard.wait()
        heard.clear()
        while batch := list(waiting)[:MAX_PACKETS]:
            status = post(url, secret, batch)
            if status in (200, 400, 413):
                for packet in batch:
                    # One may have gone already, when the queue was full
                    if waiting and waiting[0] is packet:
                        waiting.popleft()
                print(f"{'Posted' if status == 200 else f'Refused for good ({status}): dropped'} {len(batch)}")
                wait = 1
            else:
                print(f"Not taken ({status or 'no answer'}): keeping {len(batch)}, again in {wait} s")
                time.sleep(wait)
                wait = min(wait * 2, LONGEST_WAIT)


def board_lines(port: str):
    board = serial.Serial(baudrate=115200)
    board.port = port
    # Left on, these restart the board
    board.dtr = board.rts = False
    board.open()
    while True:
        yield board.readline().decode(errors="replace")


def find_port() -> str:
    ports = [port.device for port in list_ports.comports() if port.vid]
    if len(ports) != 1:
        raise SystemExit(f"Say which is the board with --port: {', '.join(ports) or 'none is connected'}")
    return ports[0]


def find_secret() -> str:
    if secret := os.environ.get("BOARD_SECRET"):
        return secret
    file = Path(__file__).with_name("secrets.yaml")
    if not file.exists():
        raise SystemExit("Set BOARD_SECRET, or board_secret in secrets.yaml")
    return yaml.safe_load(file.read_text())["board_secret"]


def main() -> None:
    options = argparse.ArgumentParser(description="Post what the board hears over USB to a Pi")
    options.add_argument("pi", help="the Pi's address, like http://localhost:3141")
    options.add_argument("--port", help="the board's USB port; found by itself when only one is connected")
    args = options.parse_args()

    waiting: deque[Packet] = deque(maxlen=CAPACITY)
    heard = threading.Event()
    url = args.pi.rstrip("/") + PACKETS_PATH
    threading.Thread(target=send, args=(url, find_secret(), waiting, heard), daemon=True).start()

    for line in board_lines(args.port or find_port()):
        if packet := read_packet(line):
            print(f"Heard one, {packet.rssi} dBm")
            waiting.append(packet)
            heard.set()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
