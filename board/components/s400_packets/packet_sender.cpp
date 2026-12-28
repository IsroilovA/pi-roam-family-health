#include "packet_sender.h"
#ifdef USE_S400_PACKETS_POST

#include <cinttypes>
#include <string>

#include <esp_crt_bundle.h>
#include <esp_heap_caps.h>
#include <esp_http_client.h>

#include "esphome/components/ble_device_base/ble_device.h"
#include "esphome/components/network/util.h"
#include "esphome/core/hal.h"
#include "esphome/core/helpers.h"
#include "esphome/core/log.h"

namespace esphome::s400_packets {

ESPHOME_LOG_TAG(TAG, "s400_packets.post");

static constexpr uint32_t MAX_PACKETS = 32;
static constexpr uint32_t STACK_SIZE = 8192;
static constexpr int TIMEOUT_MS = 10'000;
/// A weigh-in's second packet comes a second after the first: over the same connection it needs no handshake of its own.
static constexpr uint32_t KEEP_CONNECTED_MS = 5'000;
static constexpr uint32_t FIRST_WAIT_MS = 1'000;
static constexpr uint32_t LONGEST_WAIT_MS = 60'000;

/// Whether the packets are done with: taken, or never going to be.
static bool is_final(int status) { return status == 200 || status == 400 || status == 413; }

static std::string to_json(const std::vector<Packet> &packets) {
  std::string json;
  json.reserve(16 + packets.size() * 140);
  json += "{\"packets\":[";
  const uint32_t now = millis();
  for (const auto &packet : packets) {
    uint8_t mac[MAC_ADDRESS_SIZE];
    ble_device_base::uint64_to_mac_msb_first(packet.address, mac);
    char address[MAC_ADDRESS_PRETTY_BUFFER_SIZE];
    format_mac_addr_upper(mac, address);
    char data[format_hex_size(Packet::MAX_DATA)];
    format_hex_to(data, packet.data.data(), packet.size);
    char item[160];
    snprintf(item, sizeof(item), R"(%s{"address":"%s","data":"%s","rssi":%d,"age":%)" PRIu32 "}",
             &packet == packets.data() ? "" : ",", address, data, packet.rssi, now - packet.heard_at);
    json += item;
  }
  json += "]}";
  return json;
}

bool PacketSender::start() {
  return xTaskCreate([](void *self) { static_cast<PacketSender *>(self)->run_(); }, "s400_post", STACK_SIZE, this, 1,
                     &this->task_) == pdPASS;
}

void PacketSender::send(const Packet &packet) {
  if (!this->queue_.push(packet))
    ESP_LOGW(TAG, "Too many packets waiting: dropped the oldest");
  xTaskNotifyGive(this->task_);
}

void PacketSender::run_() {
  uint32_t wait = FIRST_WAIT_MS;
  while (true) {
    const auto batch = this->queue_.oldest(MAX_PACKETS);
    if (batch.packets.empty()) {
      const bool heard = ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(KEEP_CONNECTED_MS));
      if (!heard) {
        this->disconnect_();
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
      }
      continue;
    }
    if (!network::is_connected()) {
      // Costs nobody anything, so look often: they should go the moment Wi-Fi is back
      vTaskDelay(pdMS_TO_TICKS(500));
      continue;
    }

    const uint32_t started = millis();
    const int status = this->post_(batch.packets);
    ESP_LOGD(TAG, "Took %" PRIu32 " ms. Memory: %zu free, %zu in one piece, %zu at the least; stack %u unused",
             millis() - started, heap_caps_get_free_size(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT),
             heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT),
             heap_caps_get_minimum_free_size(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT), uxTaskGetStackHighWaterMark(nullptr));

    if (is_final(status)) {
      this->queue_.remove(batch);
      wait = FIRST_WAIT_MS;
      if (status == 200) {
        ESP_LOGI(TAG, "Posted %zu", batch.packets.size());
      } else {
        ESP_LOGE(TAG, "Refused for good (%d): dropped %zu", status, batch.packets.size());
      }
      continue;
    }
    ESP_LOGW(TAG, "Not taken (%d): keeping %zu, again in %" PRIu32 " s", status, batch.packets.size(), wait / 1000);
    this->disconnect_();
    vTaskDelay(pdMS_TO_TICKS(wait));
    wait = std::min(wait * 2, LONGEST_WAIT_MS);
  }
}

int PacketSender::post_(const std::vector<Packet> &packets) {
  if (this->client_ == nullptr) {
    esp_http_client_config_t config{};
    config.url = this->url_;
    config.method = HTTP_METHOD_POST;
    config.timeout_ms = TIMEOUT_MS;
    config.crt_bundle_attach = esp_crt_bundle_attach;
    // The secret goes to the configured address only, and only a plain 200 counts
    config.disable_auto_redirect = true;
    config.max_authorization_retries = -1;
    this->client_ = esp_http_client_init(&config);
    if (this->client_ == nullptr)
      return 0;
    esp_http_client_set_header(this->client_, "Content-Type", "application/json");
    esp_http_client_set_header(this->client_, "x-board-secret", this->secret_);
  }
  const std::string body = to_json(packets);
  esp_http_client_set_post_field(this->client_, body.data(), body.size());
  // Fails too when the kept connection has died meanwhile: then the next try makes a new one
  const esp_err_t error = esp_http_client_perform(this->client_);
  if (error != ESP_OK) {
    ESP_LOGW(TAG, "No answer: %s", esp_err_to_name(error));
    return 0;
  }
  return esp_http_client_get_status_code(this->client_);
}

void PacketSender::disconnect_() {
  if (this->client_ == nullptr)
    return;
  esp_http_client_cleanup(this->client_);
  this->client_ = nullptr;
}

}  // namespace esphome::s400_packets

#endif
