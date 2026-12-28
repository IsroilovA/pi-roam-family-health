#include "s400_packets.h"

#include "esphome/core/hal.h"
#include "esphome/core/helpers.h"
#include "esphome/core/log.h"

namespace esphome::s400_packets {

ESPHOME_LOG_TAG(TAG, "s400_packets");

static constexpr auto XIAOMI = ble_device_base::ESPBTUUID::from_uint16(0xFE95);

void S400Packets::setup() {
#ifdef USE_S400_PACKETS_POST
  if (!this->sender_->start())
    this->mark_failed();
#endif
}

void S400Packets::dump_config() {
#ifdef USE_S400_PACKETS_POST
  ESP_LOGCONFIG(TAG, "S400 packets: posted to the Pi");
#else
  ESP_LOGCONFIG(TAG, "S400 packets: printed only");
#endif
}

bool S400Packets::parse_device(const ble_device_base::ESPBTDevice &device) {
  const auto *data = ble_device_base::find_adv_data(device.get_service_datas(), XIAOMI);
  if (data == nullptr || !is_from_s400(*data))
    return false;

  Packet packet{
      .address = device.address_uint64(),
      .data = {},
      .size = static_cast<uint8_t>(data->size()),
      .rssi = static_cast<int8_t>(device.get_rssi()),
      .heard_at = millis(),
  };
  std::ranges::copy(*data, packet.data.begin());

  const bool wanted = carries_object(*data);
  const bool heard = wanted && this->recent_.add(packet);

  char address[ble_device_base::ESPBTDevice::MAC_ADDRESS_PRETTY_BUFFER_SIZE];
  char hex[format_hex_size(Packet::MAX_DATA)];
  device.address_str_to(address);
  format_hex_to(hex, packet.data.data(), packet.size);
  // usb_to_pi.py reads the "Heard" lines
  if (heard) {
    ESP_LOGI(TAG, "Heard %s %s %d dBm", address, hex, packet.rssi);
  } else {
    ESP_LOGD(TAG, "%s %s %s %d dBm", wanted ? "Again" : "Idle", address, hex, packet.rssi);
  }

#ifdef USE_S400_PACKETS_POST
  if (heard)
    this->sender_->send(packet);
#endif
  return true;
}

}  // namespace esphome::s400_packets
