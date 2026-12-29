// Reading what the scale sends, with real packets wherever there are some.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keyProblemOf, type Packet, type ReadPacket } from "../scale/packet.ts";
import { readPacket } from "../scale/reading/read-packet.ts";
import { keptPackets } from "../scale/recent-packets.ts";
import { sealed } from "./made-packets.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS, heard, SOCKS, STEPPED_OFF, type TestScale } from "./real-packets.ts";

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

	it("isn't read unencrypted, as anyone could have sent it", () => {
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
	const asRead = (packet: Packet, why: "noKey" | "notOpened" = "noKey"): ReadPacket => ({
		...packet,
		reading: { kind: "unreadable", why },
	});
	const [one, two] = [asRead(heard(ANNES, BAREFOOT, 0)), asRead(heard(ANNES, BAREFOOT_SECOND, 2000))];

	it("are each there once, the latest first, as heard first and as read last", () => {
		const again = asRead({ ...one, heardAt: heard(ANNES, "", 9000).heardAt }, "notOpened");
		assert.deepEqual(keptPackets([one, two, again]), [two, { ...again, heardAt: one.heardAt }]);
	});

	it("are the latest few", () => {
		const many = Array.from({ length: 200 }, (_, at) => asRead(heard(ANNES, at.toString(16), at)));
		const kept = keptPackets(many);
		assert.ok(kept.length < 100);
		assert.deepEqual(kept[0], many.at(-1));
	});
});

describe("the key", () => {
	const CARELESS: TestScale = { ...ANNES, key: "00000000000000000000000000000001" };
	/** What `sent` says with Anne's key, the latest first. */
	const problem = (...sent: Packet[]) =>
		keyProblemOf(sent.toReversed().map((packet) => ({ ...packet, reading: read(packet, ANNES) })));
	const own = heard(ANNES, BAREFOOT);
	const neighbors = heard(BENS, SOCKS);
	const underAnother = heard(ANNES, sealed(CARELESS, 7, Buffer.from("166e0901bb52e154ed26f767", "hex")));

	it("is missing where there is none, and fits where it opens a packet", () => {
		assert.equal(keyProblemOf([]), null);
		assert.equal(keyProblemOf([{ ...own, reading: readPacket(own, undefined) }]), "noKey");
		assert.equal(problem(own), null);
	});

	it("no longer fits from the first packet of its scale under another", () => {
		assert.equal(problem(own, own, own, underAnother), "notOpened");
		assert.equal(problem(own, underAnother, neighbors), "notOpened");
		assert.equal(problem(underAnother, own), null, "and fits again");
	});

	it("isn't blamed for a neighbor's scale", () => {
		assert.equal(problem(own, neighbors), null);
		assert.equal(problem(neighbors, own), null);
		assert.equal(problem(neighbors), "notOpened", "heard alone");
	});

	it("isn't blamed for a packet that says nothing", () => {
		assert.equal(problem(own, heard(ANNES, "4059d53b0a166e0901bb52e154ed26f767")), null);
	});
});
