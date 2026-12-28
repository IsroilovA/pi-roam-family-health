// Reading what the scale sends, with real packets wherever there are some.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Packet } from "../packets/packet.ts";
import { readPacket } from "../packets/reading/read-packet.ts";
import { keptPackets } from "../packets/recent-packets.ts";
import { sealed } from "./made-packets.ts";
import {
	ANNES,
	BAREFOOT,
	BAREFOOT_SECOND,
	BENS,
	heard,
	IDLE,
	SOCKS,
	STEPPED_OFF,
	type TestScale,
} from "./real-packets.ts";

const read = (packet: Packet, { key }: Pick<TestScale, "key">) => readPacket(packet, Buffer.from(key, "hex"));

describe("a packet", () => {
	it("says the weight, the pulse and the impedance at 50 kHz", () => {
		assert.deepEqual(read(heard(ANNES, BAREFOOT), ANNES), {
			kind: "weight",
			slot: 1,
			scaleTime: Date.UTC(2025, 3, 10, 2, 3, 25),
			weight: 699,
			pulse: 92,
			z50: 5432,
		});
	});

	it("says the impedance at 250 kHz of the same weigh-in", () => {
		assert.deepEqual(read(heard(ANNES, BAREFOOT_SECOND), ANNES), {
			kind: "secondImpedance",
			slot: 1,
			scaleTime: Date.UTC(2025, 3, 10, 2, 3, 25),
			z250: 4976,
		});
	});

	it("says only the weight in socks", () => {
		const reading = read(heard(BENS, SOCKS), BENS);
		assert.ok(reading.kind === "weight");
		assert.deepEqual([reading.weight, reading.pulse, reading.z50], [747, null, null]);
	});

	it("says that someone stepped off", () => {
		assert.equal(read(heard(BENS, STEPPED_OFF), BENS).kind, "steppedOff");
	});

	it("may say nothing", () => {
		assert.deepEqual(read(heard({ address: "A4:C1:38:12:34:56" }, IDLE), ANNES), { kind: "idle" });
	});

	const why = (packet: Packet, scale: Pick<TestScale, "key">) => {
		const reading = read(packet, scale);
		return reading.kind === "unreadable" ? reading.why : reading.kind;
	};

	it("isn't opened by another scale's key, or as another sender's", () => {
		assert.equal(why(heard(ANNES, BAREFOOT), BENS), "notOpened");
		assert.equal(why(heard(BENS, BAREFOOT), ANNES), "notOpened");
		const changed = BAREFOOT.replace("bc07", "bc08");
		assert.equal(why(heard(ANNES, changed), ANNES), "notOpened");
	});

	it("isn't read without a key", () => {
		assert.deepEqual(readPacket(heard(ANNES, BAREFOOT), undefined), { kind: "unreadable", why: "noKey" });
	});

	it("isn't read when it is cut short, wherever", () => {
		for (let bytes = 0; bytes < BAREFOOT.length / 2; bytes++)
			assert.match(why(heard(ANNES, BAREFOOT.slice(0, bytes * 2)), ANNES), /malformed|notOpened/, `${bytes} bytes`);
	});

	it("isn't read from another device, or unencrypted", () => {
		assert.equal(why(heard(ANNES, BAREFOOT.replace("d53b", "9a80")), ANNES), "otherDevice");
		assert.equal(why(heard(ANNES, "4059d53b0a166e0901bb52e154ed26f767"), ANNES), "unknownContent");
	});

	it("isn't read when its content is none known", () => {
		const content = (hex: string) => heard(ANNES, sealed(ANNES, 1, Buffer.from(hex, "hex")));
		assert.equal(why(content("034c0101"), ANNES), "unknownContent");
		assert.equal(why(content("166e080100000000000000"), ANNES), "unknownContent");
		assert.equal(why(content("166eff01"), ANNES), "unknownContent");
	});

	it("is read past another object, and with its address and capability in it", () => {
		const measured = "166e0901bb52e154ed26f767";
		const two = heard(ANNES, sealed(ANNES, 1, Buffer.from(`034c0101${measured}`, "hex")));
		assert.equal(why(two, ANNES), "weight");
		// The flags aren't part of what is sealed, so the real packet takes them.
		const longer = `7859d53b0a${"efbef6b2d08c"}2001${BAREFOOT.slice(10)}`;
		assert.equal(why(heard(ANNES, longer), ANNES), "weight");
	});
});

describe("the packets kept", () => {
	const barefoot = [heard(ANNES, BAREFOOT, 0), heard(ANNES, BAREFOOT_SECOND, 2000)];

	it("are each there once, the latest first, as heard first", () => {
		const again = barefoot.map((packet) => heard(ANNES, packet.data, 9000));
		for (const packets of [
			[...barefoot, ...again],
			[...again, ...barefoot.toReversed()],
		])
			assert.deepEqual(keptPackets(packets), barefoot.toReversed());
	});

	it("aren't pushed out by what other devices send", () => {
		const others = Array.from({ length: 200 }, (_, at) =>
			heard({ address: "A4:C1:38:00:00:01" }, `5859180a${at.toString(16).padStart(2, "0")}00`, 3000 + at),
		);
		const kept = keptPackets([...barefoot, ...others]);
		assert.ok(kept.length < 100);
		assert.deepEqual(kept.slice(-2), barefoot.toReversed());
	});
});
