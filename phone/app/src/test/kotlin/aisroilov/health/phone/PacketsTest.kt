package aisroilov.health.phone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PacketsTest {
    private fun packet(number: Int, address: String = "A", heardAt: Long = 0) = Packet(address, "%02x".format(number), -60, heardAt)
    private fun bytes(hex: String) = hex.chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    @Test
    fun onlyTheScalesPacketsWithContentAreWanted() {
        for (product in listOf("d930", "d53b", "cf48", "c24f")) {
            assertTrue(ScalePackets.wants(bytes("4859${product}01")))
            assertFalse("idle", ScalePackets.wants(bytes("1058${product}01")))
        }
        assertFalse("another device", ScalePackets.wants(bytes("4859010201")))
        assertFalse("the bytes swapped", ScalePackets.wants(bytes("48593bd501")))
        assertFalse("too short", ScalePackets.wants(bytes("4859d53b")))
        assertFalse(ScalePackets.wants(bytes("")))
    }

    @Test
    fun aRepeatIsHeardOnce() {
        val recent = RecentPackets()
        assertTrue(recent.add(packet(1)))
        assertTrue(recent.add(packet(2)))
        assertFalse(recent.add(packet(1, heardAt = 500).copy(rssi = -80)))
        assertTrue("another scale", recent.add(packet(1, address = "B")))
    }

    @Test
    fun eachAnswerDoesToTheQueueWhatTheContractSays() {
        for (final in listOf(200, 400, 413)) {
            val queue = PacketQueue().apply { push(packet(1)) }
            assertNull(queue.postAll { final })
            assertTrue("$final", queue.isEmpty)
        }
        for (kept in listOf(0, 204, 302, 401, 404, 429, 500, 503)) {
            val queue = PacketQueue().apply { push(packet(1)) }
            assertEquals(kept, queue.postAll { kept })
            assertFalse("$kept", queue.isEmpty)
        }
    }

    @Test
    fun theOldestGoFirstAndWhatIsHeardMeanwhileIsKept() {
        val queue = PacketQueue()
        for (i in 0 until 40) queue.push(packet(i))
        val posted = mutableListOf<List<Packet>>()
        queue.postAll {
            if (posted.isEmpty()) queue.push(packet(40))
            posted += it
            200
        }
        assertEquals(listOf(32, 9), posted.map { it.size })
        assertEquals((0..40).map(::packet), posted.flatten())
    }

    @Test
    fun aFullQueueDropsTheOldestAndNothingNewerGoesWithIt() {
        val queue = PacketQueue()
        for (i in 0 until 64) queue.push(packet(i))
        val posted = mutableListOf<Packet>()
        var first = true
        queue.postAll {
            // Everything being posted is pushed out meanwhile
            if (first) for (i in 64 until 100) queue.push(packet(i))
            if (!first) posted += it
            first = false
            200
        }
        assertEquals((36..99).map(::packet), posted)
    }

    @Test
    fun theBodyIsTheContractsWithTheAgeAtSending() {
        val packet = Packet("8C:D0:B2:F6:BE:EF", "4859d53b0a", -60, heardAt = 5_000)
        assertEquals(
            """{"packets":[{"address":"8C:D0:B2:F6:BE:EF","data":"4859d53b0a","rssi":-60,"age":1200},{"address":"8C:D0:B2:F6:BE:EF","data":"4859d53b0a","rssi":-60,"age":0}]}""",
            toJson(listOf(packet, packet.copy(heardAt = 6_200)), now = 6_200),
        )
    }
}
