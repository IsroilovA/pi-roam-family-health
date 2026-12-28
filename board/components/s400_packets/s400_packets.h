#pragma once

#include "esphome/components/ble_device_base/ble_device.h"
#include "esphome/core/component.h"

#include "packet_sender.h"
#include "recent_packets.h"

namespace esphome::s400_packets {

/// Hears the scale: prints each packet over USB and, when told where, has it posted.
class S400Packets final : public Component, public ble_device_base::ESPBTDeviceListener {
 public:
#ifdef USE_S400_PACKETS_POST
  void post_to(const char *url, const char *secret) { this->sender_ = new PacketSender(url, secret); }
#endif
  void setup() override;
  void dump_config() override;
  bool parse_device(const ble_device_base::ESPBTDevice &device) override;

 protected:
  RecentPackets recent_;
#ifdef USE_S400_PACKETS_POST
  PacketSender *sender_{nullptr};
#endif
};

}  // namespace esphome::s400_packets
