// Weighs someone who isn't there: posts what a board would hear of a scale, so the page can be tried without either.
//
//   BOARD_SECRET=… node scripts/send-weigh-in.ts http://127.0.0.1:4747 [<kg>] [--socks]
//
// The scale's key in the settings must be the test scale's, which it prints.
import { setTimeout as pause } from "node:timers/promises";
import { type Measured, packetData } from "../test/made-packets.ts";
import { ANNES } from "../test/real-packets.ts";

const [address, ...options] = process.argv.slice(2);
const secret = process.env.BOARD_SECRET;
if (address === undefined || secret === undefined) {
	console.error("usage: BOARD_SECRET=… node scripts/send-weigh-in.ts <the Pi's address> [<kg>] [--socks]");
	process.exit(1);
}
console.log(`The test scale's key: ${ANNES.key}`);

const time = Math.floor(Date.now() / 1000);
const kg = options.find((option) => option !== "--socks");
const weightKg = kg === undefined ? 60 + Math.round(Math.random() * 200) / 10 : Number(kg);
const barefoot: Measured[] = [
	{ time, weightKg, pulse: 72, ohm: 520 },
	{ time, ohm: 470 },
];
const socks: Measured[] = [{ time, weightKg, pulse: 177 }];

for (const [at, measured] of [...(options.includes("--socks") ? socks : barefoot), { time }].entries()) {
	if (at > 0) await pause(1000);
	const packets = [{ address: ANNES.address, data: packetData(ANNES, time + at, measured), rssi: -60, age: 0 }];
	const answer = await fetch(new URL("/x/aisroilov.miscale/packets", address), {
		method: "POST",
		headers: { "x-board-secret": secret },
		body: JSON.stringify({ packets }),
	});
	console.log(measured, answer.status);
}
