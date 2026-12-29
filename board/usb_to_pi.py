"""Does the board's posting for it, for development: reads what the board prints over USB and posts each packet once to a
Pi, by docs/board-packets.md. So a Pi that only answers on this computer gets them too.

    .venv/bin/python usb_to_pi.py http://localhost:3141

The secret comes from the environment (BOARD_SECRET) or else from secrets.yaml.
"""

import argparse
import json
import os
from pathlib import Path
import re
from urllib import error, request

import serial
from serial.tools import list_ports
import yaml

PACKETS_PATH = "/x/aisroilov.health/packets"
HEARD = re.compile(r"Heard ((?:[0-9A-F]{2}:){5}[0-9A-F]{2}) ([0-9a-f]+) (-?\d+) dBm")


class NoRedirect(request.HTTPRedirectHandler):
    """The secret goes to the given address only."""

    def redirect_request(self, *_):
        return None


def post(url: str, secret: str, packet: dict) -> str:
    """The answer's status, or why there was none."""
    body = json.dumps({"packets": [packet]}).encode()
    headers = {"Content-Type": "application/json", "x-board-secret": secret}
    try:
        with request.build_opener(NoRedirect).open(request.Request(url, body, headers), timeout=10) as answer:
            return str(answer.status)
    except error.HTTPError as answer:
        return str(answer.code)
    except OSError as reason:
        return str(reason)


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

    url = args.pi.rstrip("/") + PACKETS_PATH
    secret = find_secret()
    for line in board_lines(args.port or find_port()):
        if heard := HEARD.search(line):
            address, data, rssi = heard.groups()
            status = post(url, secret, {"address": address, "data": data, "rssi": int(rssi), "age": 0})
            print(f"Heard one, {rssi} dBm: {status}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
