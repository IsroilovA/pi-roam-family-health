#!/bin/sh
# The board's tests that need no board.
set -e
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -r "$out"' EXIT
c++ -std=c++20 -Wall -Wextra -o "$out/packets_test" packets_test.cpp
"$out/packets_test"
