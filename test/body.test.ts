// The body values against the ones other people's Python gives, which `body-golden.py` writes.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type BodyInput, type BodyValues, xiaomiBody } from "../body/xiaomi.ts";
import golden from "./body-golden.json" with { type: "json" };

describe("xiaomiBody", () => {
	for (const [name, { input, values }] of Object.entries(golden)) {
		it(`gives the values of ${name}`, () => assert.deepEqual(xiaomiBody(input as BodyInput), values));
	}

	it("splits lean mass into water, protein, bone and a little that has no name", () => {
		for (const { input } of [golden["a man"], golden["a woman"], golden["a child"]]) {
			const { fatFreeMassKg, waterMassKg, proteinMassKg, boneKg } = xiaomiBody(input as BodyInput);
			const rest = fatFreeMassKg - waterMassKg - proteinMassKg - boneKg;
			assert.ok(rest > 0 && rest < 1, `${rest} kg are left`);
		}
	});

	// So one impedance that belongs to another weighing shows in some values and not at all in others.
	it("takes 250 kHz only for water, protein, bone, skeletal muscle and visceral fat", () => {
		const input: BodyInput = { heightCm: 178, weightKg: 78, age: 40, sex: "male", z50: 480, z250: 430 };
		const [one, other] = [xiaomiBody(input), xiaomiBody({ ...input, z250: 450 })];
		const same: (keyof BodyValues)[] = [
			"fatPercent",
			"fatMassKg",
			"fatFreeMassKg",
			"bmrKcal",
			"bmi",
			"idealWeightKg",
		];
		for (const name of same) assert.equal(one[name], other[name], name);
		assert.ok(one.waterPercent - other.waterPercent > 2);
		assert.ok(other.proteinPercent - one.proteinPercent > 2);
	});
});
