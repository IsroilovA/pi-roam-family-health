package aisroilov.health.phone

/** The last few different packets, to tell a repeat from a new one. */
class RecentPackets {
    private val packets = ArrayDeque<Pair<String, String>>()

    /** Remembers the packet. False when it was heard before. */
    fun add(packet: Packet): Boolean {
        val key = packet.address to packet.data
        if (key in packets) return false
        // A weigh-in has two, so this covers several people, or scales, in a row
        if (packets.size == 16) packets.removeFirst()
        packets.addLast(key)
        return true
    }
}

/** Packets waiting to be posted, the oldest first. Only in memory: what waits is lost when the phone restarts. */
class PacketQueue {
    private val packets = ArrayDeque<Packet>()

    val isEmpty: Boolean @Synchronized get() = packets.isEmpty()

    /** Adds a packet. When the queue is full, the oldest goes. */
    @Synchronized
    fun push(packet: Packet) {
        if (packets.size == 64) packets.removeFirst()
        packets.addLast(packet)
    }

    /**
     * Posts what waits until all is gone, or an answer says to keep it: then that answer, else null.
     * More may be pushed meanwhile.
     */
    fun postAll(post: (List<Packet>) -> Int): Int? {
        while (true) {
            val batch = synchronized(this) { packets.take(32) }
            if (batch.isEmpty()) return null
            val status = post(batch)
            // Taken, or never going to be
            if (status != 200 && status != 400 && status != 413) return status
            synchronized(this) { packets.removeAll(batch.toSet()) }
        }
    }
}
