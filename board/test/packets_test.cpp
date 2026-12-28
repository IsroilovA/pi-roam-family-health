// The rules that need no board: which packets count, telling repeats, and the queue. Run with test/run.sh

#include <cassert>
#include <cstdio>

#include "../components/s400_packets/packet_queue.h"
#include "../components/s400_packets/recent_packets.h"

using namespace esphome::s400_packets;

static Packet packet(uint8_t number, uint64_t address = 1) {
  return {.address = address, .data = {0x48, 0x59, 0xd5, 0x3b, number}, .size = 5, .rssi = -60, .heard_at = 0};
}

static void only_the_scales_packets_count() {
  const std::array<uint8_t, 5> s400{0x48, 0x59, 0xd5, 0x3b, 1}, idle{0x10, 0x58, 0xd9, 0x30, 1}, other{0x48, 0x59, 1, 2, 1};
  assert(is_from_s400(s400) && carries_object(s400));
  assert(is_from_s400(idle) && !carries_object(idle));
  assert(!is_from_s400(other));
  assert(!is_from_s400(std::span(s400).first(3)));
  assert(!is_from_s400({}));
}

static void a_repeat_is_heard_once() {
  RecentPackets recent;
  assert(recent.add(packet(1)));
  assert(recent.add(packet(2)));
  auto again = packet(1);
  again.rssi = -80;
  again.heard_at = 500;
  assert(!recent.add(again));
  assert(recent.add(packet(1, 2)));  // another scale
}

static void the_queue_gives_the_oldest_first() {
  PacketQueue queue;
  for (uint8_t i = 0; i < 40; i++)
    assert(queue.push(packet(i)));
  const auto first = queue.oldest(32);
  assert(first.packets.size() == 32 && first.packets.front().data[4] == 0);
  queue.push(packet(40));  // heard while the request was under way
  queue.remove(first);
  const auto rest = queue.oldest(32);
  assert(rest.packets.size() == 9 && rest.packets.front().data[4] == 32 && rest.packets.back().data[4] == 40);
  queue.remove(rest);
  assert(queue.oldest(32).packets.empty());
}

static void a_full_queue_drops_the_oldest() {
  PacketQueue queue;
  for (uint8_t i = 0; i < PacketQueue::CAPACITY; i++)
    assert(queue.push(packet(i)));
  const auto sending = queue.oldest(2);
  for (uint8_t i = 64; i < 67; i++)
    assert(!queue.push(packet(i)));
  queue.remove(sending);  // all of it went already: nothing newer may go with it
  const auto left = queue.oldest(PacketQueue::CAPACITY);
  assert(left.packets.size() == PacketQueue::CAPACITY && left.packets.front().data[4] == 3);
}

int main() {
  only_the_scales_packets_count();
  a_repeat_is_heard_once();
  the_queue_gives_the_oldest_first();
  a_full_queue_drops_the_oldest();
  puts("ok");
}
