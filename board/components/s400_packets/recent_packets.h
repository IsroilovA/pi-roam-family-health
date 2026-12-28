#pragma once

#include "packet.h"

namespace esphome::s400_packets {

/// The last few different packets, to tell a repeat from a new one.
class RecentPackets {
 public:
  /// Remembers the packet. False when it was heard before.
  bool add(const Packet &packet) {
    for (const auto &known : this->packets_) {
      if (known.same_as(packet))
        return false;
    }
    this->packets_[this->next_] = packet;
    this->next_ = (this->next_ + 1) % this->packets_.size();
    return true;
  }

 protected:
  // A weigh-in has two, so this covers several people, or scales, in a row
  std::array<Packet, 16> packets_{};
  size_t next_{0};
};

}  // namespace esphome::s400_packets
