package aisroilov.health.phone

/** What one advertisement of the scale carried, unchanged: the app has no key and understands none of it. */
data class Packet(
    val address: String,
    /** The service data for `fe95`, in hex. */
    val data: String,
    val rssi: Int,
    /** In milliseconds since the phone started, sleep included. */
    val heardAt: Long,
)

/** How an S400's packet with content starts: the content bit, then the product number, the low byte first. */
object ScalePackets {
    private val PRODUCTS = listOf(0x30D9, 0x3BD5, 0x48CF, 0x4FC2)

    val MASK = byteArrayOf(0x40, 0, -1, -1)
    val STARTS = PRODUCTS.map { byteArrayOf(0x40, 0, it.toByte(), (it shr 8).toByte()) }

    /** Whether to pass it on. The chip has asked the same already, but not every phone's can. */
    fun wants(data: ByteArray): Boolean =
        data.size in 5..27 && STARTS.any { start -> start.indices.all { (data[it].toInt() xor start[it].toInt()) and MASK[it].toInt() == 0 } }
}

/** The request's body, as docs/board-packets.md says. */
fun toJson(packets: List<Packet>, now: Long): String =
    packets.joinToString(",", """{"packets":[""", "]}") {
        """{"address":"${it.address}","data":"${it.data}","rssi":${it.rssi},"age":${now - it.heardAt}}"""
    }
