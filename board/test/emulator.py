"""Runs the board's program in Espressif's emulator against a Pi that answers badly at first, and checks what it posts.

    .venv/bin/python test/emulator.py path/to/qemu-system-xtensa
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
import time

BOARD = Path(__file__).parent.parent
SENT = 20
NO_ANSWER = "no answer"
# What the Pi answers, one after the other; then 200
ANSWERS = [401, 503, 302, NO_ANSWER, 200, 400, 413, 200, 500]


class Pi(BaseHTTPRequestHandler):
    requests: list[tuple[int | str, float, list[dict]]] = []

    def do_POST(self):
        assert self.path == "/x/aisroilov.miscale/packets", self.path
        assert self.headers["x-board-secret"] == "made-up-secret"
        packets = json.loads(self.rfile.read(int(self.headers["content-length"])))["packets"]
        number = len(Pi.requests)
        answer = ANSWERS[number] if number < len(ANSWERS) else 200
        Pi.requests.append((answer, time.monotonic(), packets))
        print(f"{answer}: {[number_of(packet) for packet in packets]}, oldest {packets[0]['age']} ms", flush=True)
        if answer == NO_ANSWER:
            time.sleep(20)
            return
        self.send_response(answer)
        if answer == 302:
            self.send_header("location", "/elsewhere")
        if answer == 401:
            self.send_header("www-authenticate", 'Basic realm="hub"')
        self.send_header("content-length", "2")
        self.end_headers()
        self.wfile.write(b"{}")

    def log_message(self, *_):
        pass


def number_of(packet: dict) -> int:
    return int(packet["data"][8:10], 16)


def check() -> None:
    expected: list[int] = []
    next_number = 1
    for i, (answer, at, packets) in enumerate(Pi.requests):
        numbers = [number_of(packet) for packet in packets]
        # What was kept comes again, then what was heard since: each once, the oldest first
        assert numbers[: len(expected)] == expected, (numbers, expected)
        fresh = numbers[len(expected) :]
        assert fresh == list(range(next_number, next_number + len(fresh))), (fresh, next_number)
        next_number += len(fresh)
        for packet in packets:
            assert packet["address"] == "01:02:03:04:05:06" and packet["rssi"] == -60, packet
        if expected:
            _, before, earlier = Pi.requests[i - 1]
            aged = packets[0]["age"] - earlier[0]["age"]
            assert abs(aged - (at - before) * 1000) < 1500, aged
        expected = [] if answer in (200, 400, 413) else numbers
    assert not expected and next_number == SENT + 1, (expected, next_number)


def main() -> None:
    subprocess.run([BOARD / ".venv/bin/esphome", "compile", BOARD / "test/emulator.yaml"], check=True, stdout=subprocess.DEVNULL)
    image = next(BOARD.glob("**/miscale-board-emulator/build/firmware.factory.bin"))
    server = ThreadingHTTPServer(("127.0.0.1", 8765), Pi)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory() as folder:
        flash = Path(folder, "flash.bin")
        shutil.copy(image, flash)
        with flash.open("r+b") as file:
            file.truncate(4 * 1024 * 1024)
        log = Path(folder, "log")
        with log.open("wb") as output:
            emulator = subprocess.Popen(
                [sys.argv[1], "-nographic", "-machine", "esp32", "-drive", f"file={flash},if=mtd,format=raw"]
                + ["-nic", "user,model=open_eth"],
                stdin=subprocess.DEVNULL,
                stdout=output,
                stderr=subprocess.STDOUT,
            )
        try:
            time.sleep(100)
        finally:
            emulator.kill()
        text = log.read_text(errors="replace")
    try:
        check()
        assert "made-up-secret" not in text and "10.0.2.2" not in text, "the log shows the secret or the Pi's address"
    except AssertionError:
        print(text)
        raise
    print("ok")


if __name__ == "__main__":
    main()
