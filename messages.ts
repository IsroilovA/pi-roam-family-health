// The texts people read.
import { type EpochMs, formatNumber, formatTime } from "@earendil-works/pi-roam/v1";
import { miscalePlugin } from "./plugin.ts";

const tenths = (value: number) => formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const whole = (value: number) => formatNumber(value, { maximumFractionDigits: 0 });
const counted = (count: number, one: string) => `${formatNumber(count)} ${one}${count === 1 ? "" : "s"}`;
const thisYear = (at: EpochMs) => new Date(at).getFullYear() === new Date().getFullYear();
const day = (at: EpochMs) =>
	formatTime(at, { month: "short", day: "numeric", ...(thisYear(at) ? {} : { year: "numeric" }) });
const time = (at: EpochMs) => formatTime(at, { hour: "numeric", minute: "2-digit" });
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

export const messages = miscalePlugin.messages({
	en: {
		scale: "Scale",
		tickRead: "See everyone's weigh-ins",
		tickCorrect: "Change people and weigh-ins",
		tickEdit: "Change settings",

		// Values with their units.
		kg: (value: number) => `${tenths(value)} kg`,
		kgUnit: "kg",
		tenths,
		percent: (value: number) => `${tenths(value)}%`,
		wholePercent: (value: number) => `${whole(value)}%`,
		kcal: (value: number) => `${whole(value)} kcal`,
		bpm: (value: number) => `${whole(value)} bpm`,
		level: whole,
		index: tenths,
		tick: (value: number) => formatNumber(value),
		ohm: (value: number) => `${tenths(value)} Ω`,
		share: (percent: number, mass: number) => `${tenths(percent)}% · ${tenths(mass)} kg`,

		// Days and times.
		when: (at: EpochMs, now: EpochMs) => {
			if (now - at < 5 * 60_000) return "Just now";
			const days = Math.round((midnight(now) - midnight(at)) / 86_400_000);
			if (days <= 0) return "Today";
			if (days === 1) return "Yesterday";
			if (days < 14) return `${days} days ago`;
			if (days < 60) return `${Math.round(days / 7)} weeks ago`;
			if (days < 730) return `${Math.round(days / 30.44)} months ago`;
			return `${Math.round(days / 365.25)} years ago`;
		},
		day,
		time,
		dayAndTime: (at: EpochMs) => `${formatTime(at, { weekday: "short" })}, ${day(at)}, ${time(at)}`,
		toTheSecond: (at: EpochMs) => formatTime(at, { dateStyle: "medium", timeStyle: "medium" }),
		month: (at: EpochMs) => formatTime(at, { month: "short" }),
		year: (at: EpochMs) => formatTime(at, { year: "numeric" }),

		// The trend, said.
		never: "Not weighed yet",
		first: "First weigh-in",
		longAgo: "It's been a while",
		notThen: "Not weighed in this time",
		back: (after: string) => `Back after ${after}`,
		few: (count: number) => `${counted(count, "weigh-in")} so far`,
		steady: (span: string) => `Steady for ${span}`,
		up: (by: string, span: string) => `Up ${by} in ${span}`,
		down: (by: string, span: string) => `Down ${by} in ${span}`,
		spanOf: (count: number, unit: "day" | "week" | "month" | "year") => counted(count, unit),
		spanMonth: "a month",
		spanQuarter: "3 months",
		spanYear: "a year",
		range: "How far back",
		rangeMonth: "Month",
		rangeQuarter: "3 months",
		rangeYear: "Year",
		rangeAll: "All",
		chartOf: (what: string, said: string) => `${what}: ${said}`,
		weightOf: (name: string) => `${name}'s weight`,

		// The family.
		family: "Family",
		whoIsIn: "Who's in the family?",
		addEveryone: "Add everyone who will step on, so the scale can tell you apart.",
		addPerson: "Add a person",
		stepOn: "Step on, barefoot",
		settings: "Settings",
		notSetUp: "Set up the scale",
		needsSetUp: "It needs its key, and a secret for the board that hears it.",

		// Someone has just stepped on.
		welcome: (name: string) => `Welcome, ${name}. Your trend starts here.`,
		welcomeBack: (said: string) => `${said}. Good to see you!`,
		weightOnly: "Weight only this time. Barefoot, the scale can tell the rest too.",
		seeEverything: "See everything",
		notThem: (name: string) => `Not ${name}?`,

		// Whose a weigh-in is.
		whose: "Whose is this?",
		whoseIs: (weight: string) => `Whose is ${weight}?`,
		last: (weight: string) => `Last ${weight}`,
		firstTime: "First time",
		someoneNew: "Someone new",
		nobodys: "Nobody's",
		nobodysText: "For a guest, a suitcase or the cat.",
		moreAsked: (count: number) => `${formatNumber(count)} more after this`,
		weighInGone: "This weigh-in was deleted meanwhile.",
		weighInGiven: "Someone else has just said whose this is.",
		personGone: "This person was removed meanwhile.",

		// A person.
		changePerson: (name: string) => `Change ${name}`,
		startsHere: "The trend starts here.",
		notYet: "Step on, barefoot, and your trend starts here.",
		name: "Name",
		sex: "Sex",
		female: "Female",
		male: "Male",
		bornOn: "Birth date",
		heightCm: "Height in cm",
		whatFor: "The body values are worked out from these.",
		whoTheyAre: (sex: string, age: number, heightCm: number) => `${sex} · ${age} · ${formatNumber(heightCm)} cm`,
		remove: "Remove",
		removeStart: "Remove…",
		removePerson: (name: string) => `Remove ${name}?`,
		removePersonText: "This deletes their weigh-ins too.",
		save: "Save",

		// Their weigh-ins.
		weighIns: (count: number) => counted(count, "weigh-in"),
		showOlder: "Show older",
		onlyWeight: "Weight only",
		whoseRow: "Whose",
		delete: "Delete",
		deleteWeighIn: (weight: string) => `Delete ${weight}?`,

		// The body.
		madeOf: "Made of",
		madeOfThen: (at: EpochMs) => `Made of, ${day(at)}`,
		weightOnlySoFar: "Weight only in this time. Barefoot, the scale can tell the rest too.",
		bodyValues: "Body values",
		bodyValuesAt: (age: number) => `Body values, age ${age}`,
		allValues: (count: number) => `All ${count} values`,
		fewerValues: "Fewer values",
		estimates: "Xiaomi's estimates, not medical values.",
		fat: "Fat",
		fatNote: "How much of the weight is fat.",
		muscle: "Muscle",
		muscleNote: "All of it: arms and legs, heart and the rest, with the water in it.",
		water: "Water",
		waterNote: "Most of it is in the muscles. It moves from day to day.",
		visceralFat: "Visceral fat",
		visceralFatNote: "The fat around the organs, as a level from 1 to 59.",
		skeletalMuscle: "Skeletal muscle",
		skeletalMuscleNote: "The muscles that move you, a part of all muscle.",
		protein: "Protein",
		proteinNote: "What the muscles are built of.",
		bone: "Bone",
		boneNote: "The minerals in the bones. It hardly ever changes.",
		fatFree: "Without fat",
		fatFreeNote: "The weight less its fat.",
		restingEnergy: "Energy at rest",
		restingEnergyNote: "What the body uses in a day, lying still.",
		bmi: "BMI",
		bmiNote: "Weight for height: kilograms by square meter.",
		pulse: "Pulse",
		pulseNote: "While standing on the scale.",
		idealWeight: "Ideal weight",
		idealWeightNote: "Xiaomi's, from height alone.",

		// What the board heard.
		details: "Details",
		boardHeard: "Last heard",
		boardNotHeard: "Not since Pi started",
		packets: "Latest packets",
		noPackets: "None since Pi started.",
		heardWith: (at: EpochMs, rssi: number) =>
			`${formatTime(at, { dateStyle: "medium", timeStyle: "medium" })} · ${formatNumber(rssi)} dBm`,
		z250: "Impedance at 250 kHz",
		steppedOff: "Stepped off",
		idle: "Nothing measured",
		ofWeighIn: (at: EpochMs, slot: number) =>
			`The scale's time: ${formatTime(at, { dateStyle: "medium", timeStyle: "medium" })}, profile ${slot}`,
		malformed: "Not a Xiaomi packet, or cut short",
		otherDevice: "Another Xiaomi device",
		noKey: "The key isn't entered",
		notOpened: "Another scale's, or the key is wrong",
		unknownContent: "Unknown content",
		noKeyProblem: "Heard a scale. Enter its key in Settings to read it.",
		notOpenedProblem:
			"Heard a scale, but the key doesn't open what it sends. It is another scale's, or the key is wrong.",

		// Settings.
		people: "People",
		scaleAndBoard: "Scale and board",
		key: "Key",
		keyEntered: "Entered",
		notEntered: "Not entered",
		keyNote: "The scale's bind key, from your Xiaomi account. It is never shown again.",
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
