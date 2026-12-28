"""Hears the Xiaomi S400 scale's packets and posts them, as docs/board-packets.md says."""

from ipaddress import ip_address
from urllib.parse import urlsplit

import esphome.codegen as cg
from esphome.components import ble_device_base, esp32
import esphome.config_validation as cv
from esphome.const import CONF_ADDRESS

DEPENDENCIES = ["esp32_ble_tracker"]

CONF_POST = "post"
CONF_SECRET = "secret"

PACKETS_PATH = "/x/aisroilov.miscale/packets"

S400Packets = cg.esphome_ns.namespace("s400_packets").class_(
    "S400Packets", cg.Component, ble_device_base.ESPBTDeviceListener
)


def pi_address(value):
    """An https address without a path. Plain http only inside the home, for tests: it shows the secret to the network."""
    parts = urlsplit(cv.string_strict(value))
    if not parts.hostname or parts.path.strip("/") or parts.query:
        raise cv.Invalid("Give the Pi's address without a path, like https://pi.example.com")
    if parts.scheme != "https" and not (parts.scheme == "http" and _is_private(parts.hostname)):
        raise cv.Invalid("The Pi's address must start with https://")
    return f"{parts.scheme}://{parts.netloc}"


def _is_private(host):
    try:
        return ip_address(host).is_private
    except ValueError:
        return False


POST_SCHEMA = cv.Schema(
    {
        cv.Required(CONF_ADDRESS): cv.sensitive(pi_address),
        cv.Required(CONF_SECRET): cv.sensitive(cv.All(cv.string_strict, cv.Length(min=1))),
    }
)

CONFIG_SCHEMA = (
    cv.Schema(
        {
            cv.GenerateID(): cv.declare_id(S400Packets),
            # Left out: the packets are only printed over USB
            cv.Optional(CONF_POST): cv.All(cv.requires_component("network"), POST_SCHEMA),
        }
    )
    .extend(ble_device_base.BLE_DEVICE_SCHEMA)
    .extend(cv.COMPONENT_SCHEMA)
)


async def to_code(config):
    var = await ble_device_base.new_ble_device_component(config)
    if post := config.get(CONF_POST):
        cg.add_define("USE_S400_PACKETS_POST")
        esp32.request_http_client()
        # The usual smaller one lacks some that Cloudflare and others use
        esp32.require_full_certificate_bundle()
        # Takes memory for a connection only while it is used: about 20 kB less at the tightest moment
        esp32.add_idf_sdkconfig_option("CONFIG_MBEDTLS_DYNAMIC_BUFFER", True)
        cg.add(var.post_to(post[CONF_ADDRESS] + PACKETS_PATH, post[CONF_SECRET]))
