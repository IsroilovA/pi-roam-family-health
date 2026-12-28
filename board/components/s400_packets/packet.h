#pragma once

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <span>

namespace esphome::s400_packets {

/// What one advertisement of the scale carried, unchanged: the board has no key and understands none of it.
struct Packet {
  /// An advertisement holds 31 bytes, 4 of them for the length, the type and the UUID.
  static constexpr size_t MAX_DATA = 27;

  uint64_t address;
  std::array<uint8_t, MAX_DATA> data;
  uint8_t size;
  int8_t rssi;
  /// The board's own clock, in milliseconds since it started.
  uint32_t heard_at;

  std::span<const uint8_t> bytes() const { return {this->data.data(), this->size}; }

  /// The scale repeats a packet many times; the plugin too knows it by its address and data.
  bool same_as(const Packet &other) const {
    return this->address == other.address && std::ranges::equal(this->bytes(), other.bytes());
  }
};

/// Whether service data of UUID fe95 comes from an S400. Many Xiaomi devices use that UUID.
inline bool is_from_s400(std::span<const uint8_t> data) {
  if (data.size() < 5 || data.size() > Packet::MAX_DATA)
    return false;
  const uint16_t product = data[2] | data[3] << 8;
  return product == 0x30D9 || product == 0x3BD5 || product == 0x48CF || product == 0x4FC2;
}

/// Whether it carries an object, such as a measurement. Without one it only says that the scale is there.
inline bool carries_object(std::span<const uint8_t> data) {
  const uint16_t frame_control = data[0] | data[1] << 8;
  return frame_control & 0x0040;
}

}  // namespace esphome::s400_packets
