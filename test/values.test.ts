// From a saved weigh-in and a person to the values people read, and when stepping on barefoot is asked for.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf } from "@earendil-works/pi-roam/v1";
import { barefootHint } from "../body/barefoot.ts";
import { type Body, bodyOf, buildOf, VALUES, WEIGHT_CARD_VALUES } from "../body/values.ts";
import { dayHere, type Person, type PersonId } from "../people/person.ts";
import type { WeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";
import golden from "./body-golden.json" with { type: "json" };

const { input, values } = golden["a man"];
const at = epochOf(new Date(2026, 5, 1, 7).getTime());
// Casts: made-up ids.
const PERSON: Person = {
	person: "one" as PersonId,
	account: null,
	name: "One",
	sex: "male",
	// Had their birthday this year.
	bornOn: `${2026 - input.age}-03-01`,
	heightCm: input.heightCm,
	color: 1,
};
const WEIGH_IN: WeighIn = {
	weighIn: "one" as WeighInId,
	person: PERSON.person,
	at,
	weight: Math.round(input.weightKg * 10),
	pulse: 64,
	z50: Math.round(input.z50 * 10),
	z250: Math.round(input.z250 * 10),
};
const body = (weighIn: Partial<WeighIn> = {}) => bodyOf(buildOf(PERSON, dayHere(at)), { ...WEIGH_IN, ...weighIn });

describe("the values of a weigh-in", () => {
	it("are the scale's own, each under its name", () => {
		const shown = Object.fromEntries(VALUES.map((value) => [value.name, value.of(body()!)]));
		assert.deepEqual(shown, {
			fat: values.fatPercent,
			muscle: values.muscleKg,
			water: values.waterPercent,
			visceralFat: values.visceralFat,
			skeletalMuscle: values.skeletalMuscleKg,
			protein: values.proteinPercent,
			bone: values.boneKg,
			fatFree: values.fatFreeMassKg,
			restingEnergy: values.bmrKcal,
			bmi: values.bmi,
			pulse: 64,
			idealWeight: values.idealWeightKg,
		});
	});

	it("say of a share what it weighs", () => {
		const masses = Object.fromEntries(VALUES.flatMap(({ name, mass }) => (mass ? [[name, mass(body()!)]] : [])));
		assert.deepEqual(masses, { fat: values.fatMassKg, water: values.waterMassKg, protein: values.proteinMassKg });
	});

	it("are fat, muscle and water right after stepping on", () => {
		assert.deepEqual(
			WEIGHT_CARD_VALUES.map(({ name }) => name),
			["fat", "muscle", "water"],
		);
	});

	it("need both impedances", () => {
		assert.equal(body({ z50: null }), undefined);
		assert.equal(body({ z250: null }), undefined);
	});
});

describe("stepping on barefoot", () => {
	const then = (days: number): Body => ({ ...body()!, at: epochOf(at - days * 86_400_000) });

	it("is asked for before the first body values, and after a weigh-in without", () => {
		assert.equal(barefootHint([], undefined), "barefootFirst");
		assert.equal(barefootHint([], at), "barefootFirst");
		assert.equal(barefootHint([then(3)], at), "barefootNext");
		assert.equal(barefootHint([then(3), then(0)], at), undefined);
	});
});
