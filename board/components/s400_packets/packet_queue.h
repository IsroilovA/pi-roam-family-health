#pragma once

#include <mutex>
#include <vector>

#include "packet.h"

namespace esphome::s400_packets {

/// Packets waiting to be posted, the oldest first. The Bluetooth side adds while the posting task reads and removes.
class PacketQueue {
 public:
  static constexpr uint32_t CAPACITY = 64;

  /// Some of the oldest packets, and what to hand back to remove exactly these.
  struct Batch {
    std::vector<Packet> packets;
    uint32_t end;
  };

  /// Adds a packet. False when the queue was full and the oldest had to go.
  bool push(const Packet &packet) {
    std::lock_guard lock(this->mutex_);
    const bool full = this->end_ - this->begin_ == CAPACITY;
    if (full)
      this->begin_++;
    this->packets_[this->end_++ % CAPACITY] = packet;
    return !full;
  }

  Batch oldest(uint32_t most) {
    std::lock_guard lock(this->mutex_);
    Batch batch{.packets = {}, .end = this->begin_ + std::min(most, this->end_ - this->begin_)};
    batch.packets.reserve(batch.end - this->begin_);
    for (uint32_t i = this->begin_; i != batch.end; i++)
      batch.packets.push_back(this->packets_[i % CAPACITY]);
    return batch;
  }

  /// Removes what the batch holds, less what already went because the queue was full.
  void remove(const Batch &batch) {
    std::lock_guard lock(this->mutex_);
    if (static_cast<int32_t>(batch.end - this->begin_) > 0)
      this->begin_ = batch.end;
  }

 protected:
  std::mutex mutex_;
  std::array<Packet, CAPACITY> packets_;
  // Counted on and on, so a packet keeps its number while others come and go
  uint32_t begin_{0};
  uint32_t end_{0};
};

}  // namespace esphome::s400_packets
