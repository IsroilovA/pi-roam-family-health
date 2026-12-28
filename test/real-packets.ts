// Packets of an S400: real ones, from xiaomi-ble's tests (see THIRD_PARTY_NOTICES.md). The
// keys are of those tests, no one's own.
import { epochOf } from "@earendil-works/pi-roam/v1";
import type { Packet } from "../packets/packet.ts";

export type TestScale = { readonly address: string; readonly key: string };

export const ANNES: TestScale = { address: "8C:D0:B2:F6:BE:EF", key: "0728974d657a4b60964c1b1677f35f7c" };
export const BENS: TestScale = { address: "04:AE:47:67:C6:7C", key: "02d2900363ef629c736a4549677acbee" };

/** Of `ANNES`: 69.9 kg, 92 bpm, 543.2 Ω, and then 497.6 Ω. */
export const BAREFOOT = "4859d53b0abc078ff2348c844138e930220000009e538599";
export const BAREFOOT_SECOND = "4859d53b0bd6ef0b25db72785e7e2f46d6000000d8642df6";
/** Of `BENS`: 74.7 kg alone, and then nothing. */
export const SOCKS = "4859d53b71530438b5894b242c209908da000000479ecda3";
export const STEPPED_OFF = "4859d53b72036c6794355a19dbc864bfb3000000e4151dc8";
/** Of a scale nobody has set up. It names its own address, `A4:C1:38:12:34:56`. */
export const IDLE = "1059c24f0456341238c1a4";

/** `data` as the board heard it `at` milliseconds after some moment. */
export const heard = ({ address }: Pick<TestScale, "address">, data: string, at = 0): Packet => ({
	address,
	data,
	rssi: -60,
	heardAt: epochOf(1_800_000_000_000 + at),
});
