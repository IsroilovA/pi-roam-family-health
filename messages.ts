// The texts people read.
import { type EpochMs, formatNumber, formatTime } from "@earendil-works/pi-roam/v1";
import { miscalePlugin } from "./plugin.ts";

const at = (time: EpochMs) => formatTime(time, { dateStyle: "medium", timeStyle: "medium" });
const tenths = (value: number) => formatNumber(value, { minimumFractionDigits: 1 });

export const messages = miscalePlugin.messages({
	en: {
		scale: "Scale",
		tickRead: "See measurements",
		tickEdit: "Change settings",

		// The weigh-in.
		notSetUp: "Set up the scale",
		needsSetUp: "It needs its key, and a secret for the board that hears it.",
		nothingYet: "Step on the scale",
		barefoot: "Barefoot, or it measures only the weight.",
		kg: (value: number) => `${tenths(value)} kg`,
		ohm: (value: number) => `${tenths(value)} Ω`,
		percent: (value: number) => `${tenths(value)}%`,
		bpm: (value: number) => `${formatNumber(value)} bpm`,
		kcal: (value: number) => `${formatNumber(value)} kcal`,
		plain: (value: number) => formatNumber(value),
		heardAt: at,
		pulse: "Pulse",
		z50: "Impedance at 50 kHz",
		z250: "Impedance at 250 kHz",
		notMeasured: "Not measured",

		// Who stands on it.
		you: "Who is weighed",
		youNote: "Kept in this browser only.",
		height: "Height in cm",
		age: "Age",
		sex: "Sex",
		choose: "Choose",
		female: "Female",
		male: "Male",

		// The body values.
		body: "Body values",
		estimates: "Xiaomi's estimates, not medical values.",
		needsBarefoot: "Step on the scale barefoot for these.",
		needsSecond: "The second impedance is still missing.",
		needsYou: "Enter height, age and sex for these.",
		fatPercent: "Fat",
		muscleKg: "Muscle",
		waterPercent: "Water",
		boneKg: "Bone",
		visceralFat: "Visceral fat level",
		proteinPercent: "Protein",
		skeletalMuscleKg: "Skeletal muscle",
		bmi: "BMI",
		idealWeightKg: "Ideal weight",
		bmrKcal: "Basal metabolic rate, a day",
		fatMassKg: "Fat mass",
		fatFreeMassKg: "Fat-free mass",
		waterMassKg: "Water mass",
		proteinMassKg: "Protein mass",

		// What came in.
		details: "Details",
		board: "Board",
		boardHeard: "Last heard",
		boardNotHeard: "Not since Pi started",
		packets: "Latest packets",
		noPackets: "None since Pi started.",
		heardWith: (time: EpochMs, rssi: number) => `${at(time)} · ${formatNumber(rssi)} dBm`,
		steppedOff: "Stepped off",
		idle: "Nothing measured",
		ofWeighIn: (time: EpochMs, slot: number) => `The scale's time: ${at(time)}, profile ${slot}`,

		// Why a packet can't be read.
		malformed: "Not a Xiaomi packet, or cut short",
		otherDevice: "Another Xiaomi device",
		noKey: "The key isn't entered",
		notOpened: "Another scale's, or the key is wrong",
		unknownContent: "Unknown content",

		// What is wrong with the key.
		noKeyProblem: "Heard a scale. Enter its key in Settings to read it.",
		notOpenedProblem:
			"Heard a scale, but the key doesn't open what it sends. It is another scale's, or the key is wrong.",
		openSettings: "Settings",

		// Settings.
		key: "Key",
		keyEntered: "Entered",
		notEntered: "Not entered",
		keyNote: "The scale's bind key, from your Xiaomi account. It is never shown again.",
		save: "Save",
		notAKey: "Enter a key of 32 digits and letters from A to F.",
		boardNote: "The board sends this secret with what it hears. It is shown only once.",
		secret: "Secret",
		secretMade: "Made",
		secretNotMade: "Not made",
		makeSecret: "Make secret",
		replaceSecret: "Replace…",
		replaceTitle: "Replace the board's secret?",
		replaceText: "The board isn't heard until it has the new one.",
		replace: "Replace",
		secretOnce: "Copy it now. It isn't shown again.",
		copied: "Copied",
		copySecret: "Copy secret",
	},
});
