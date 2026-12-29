// Which page of the family is shown, by where the reader is and who they are here.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pageOf } from "../family/page/page-of.ts";
import { FAMILY, type Spot, START } from "../family/page/route.ts";
import type { Person, PersonId } from "../people/person.ts";

// Casts: made-up ids, and all of a person that counts here.
const one = (name: string) => ({ person: name as PersonId, name }) as Person;
const [NORA, THEO] = [one("nora"), one("theo")];
const ME: Spot = { at: "me" };
const at = ({ person }: Person): Spot => ({ at: "person", person });

const HERE = { people: [NORA, THEO], me: NORA, isSetUp: true, canAnswer: true, isNotHere: false };
const NEW = { ...HERE, me: undefined };

describe("the page shown", () => {
	it("is the reader's own to start with, and from their own card", () => {
		for (const spot of [START, ME, at(NORA)]) assert.deepEqual(pageOf(spot, HERE), { at: "me", person: NORA });
	});

	it("is the family's or another's where they go", () => {
		assert.deepEqual(pageOf(FAMILY, HERE), { at: "family" });
		assert.deepEqual(pageOf(at(THEO), HERE), { at: "person", person: THEO });
		assert.deepEqual(pageOf(at(one("gone")), HERE), { at: "family" });
	});

	it("asks once who they are, and again where they ask for their own", () => {
		assert.deepEqual(pageOf(START, NEW), { at: "whichIsYou" });
		assert.deepEqual(pageOf(START, { ...NEW, isNotHere: true }), { at: "family" });
		assert.deepEqual(pageOf(ME, { ...NEW, isNotHere: true }), { at: "whichIsYou" });
	});

	it("never asks who can't answer", () => {
		for (const spot of [START, ME]) assert.deepEqual(pageOf(spot, { ...NEW, canAnswer: false }), { at: "family" });
	});

	it("says that there is no scale while nobody is there either", () => {
		const empty = { ...NEW, people: [], isSetUp: false };
		for (const spot of [START, FAMILY]) assert.deepEqual(pageOf(spot, empty), { at: "notSetUp" });
		assert.deepEqual(pageOf(START, { ...empty, isSetUp: true }), { at: "whichIsYou" });
		assert.deepEqual(pageOf(START, { ...HERE, isSetUp: false }), { at: "me", person: NORA });
	});
});
