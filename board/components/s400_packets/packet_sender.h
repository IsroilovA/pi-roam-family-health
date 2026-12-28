#pragma once

#include "esphome/core/defines.h"
#ifdef USE_S400_PACKETS_POST

#include <esp_http_client.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include "packet_queue.h"

namespace esphome::s400_packets {

/// Posts packets to the plugin, by docs/board-packets.md. In a task of its own: a slow request, or the seconds an https
/// handshake takes, must not keep the main loop from hearing the next packet.
class PacketSender {
 public:
  PacketSender(const char *url, const char *secret) : url_(url), secret_(secret) {}

  bool start();
  void send(const Packet &packet);

 protected:
  void run_();
  /// The answer's status, or 0 when there was none.
  int post_(const std::vector<Packet> &packets);
  void disconnect_();

  const char *url_;
  const char *secret_;
  PacketQueue queue_;
  TaskHandle_t task_{nullptr};
  /// Stays connected for a moment after a post.
  esp_http_client_handle_t client_{nullptr};
};

}  // namespace esphome::s400_packets

#endif
