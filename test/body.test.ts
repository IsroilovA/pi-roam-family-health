// The body values against the ones other people's Python gives, which `body-golden.py` writes: one body for each limit.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type BodyInput, xiaomiBody } from "../body/xiaomi.ts";
import golden from "./body-golden.json" with { type: "json" };

it("gives the values other people's code gives", () => {
	for (const [name, { input, values }] of Object.entries(golden))
		assert.deepEqual(xiaomiBody(input as BodyInput), values, name);
});
