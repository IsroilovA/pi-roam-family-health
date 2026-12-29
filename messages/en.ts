// English, which the other languages follow.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { SpanUnit } from "../trend/span.ts";
import type { Unit } from "../trend/trend.ts";
import {
	date,
	day,
	dayAndTime,
	daysAgo,
	daysBetween,
	month,
	monthName,
	plain,
	tenths,
	time,
	toTheSecond,
	whole,
	year,
} from "./numbers.ts";

const counted = (count: number, one: string) => `${plain(count)}\u00a0${one}${count === 1 ? "" : "s"}`;
/** `a month`, `3 months`. */
const span = (count: number, unit: SpanUnit) => (count === 1 ? `a ${unit}` : counted(count, unit));
const amount = (value: number, unit: Unit) =>
	({
		percent: `${tenths(value)}\u00a0points`,
		kg: `${tenths(value)}\u00a0kg`,
		kcal: `${whole(value)}\u00a0kcal`,
		bpm: `${whole(value)}\u00a0bpm`,
		level: whole(value),
		index: tenths(value),
	})[unit];

const between = (from: number | undefined, to: number | undefined, text: (value: number) => string, unit = "") => {
	if (from === undefined) return `under ${text(to ?? 0)}${unit}`;
	return to === undefined ? `from ${text(from)}${unit}` : `${text(from)}–${text(to)}${unit}`;
};

/** In the order of `COLORS` in `people/person.ts`. */
const COLORS = ["Blue", "Orange", "Green", "Purple", "Pink", "Teal", "Olive", "Indigo"];

export const en = {
	familyHealth: "Family Health",
	noFamily: "There's no family here yet.",
	health: "Health",
	tickRead: "See everyone's weigh-ins",
	tickCorrect: "Change people and weigh-ins",
	tickRemove: "Remove people with all their weigh-ins",
	tickSetUp: "Set up the scale's key and the board",
	tickUse: "Read and assign weigh-ins, delete unassigned ones",

	// What agents may, in Pi's settings.
	agentsNote: "Only in a family's project.",
	agentsHidden: "Disabled here: agents here and below can't see the family's weigh-ins.",
	agentsFamily: "See everyone's latest weigh-ins",
	agentsHistory: "See a person's weigh-ins over time",
	agentsEstimate: "Estimate a guest's body values",
	agentsGive: "Say whose a weigh-in is",
	agentsDelete: "Delete unassigned weigh-ins",

	// Values with their units.
	kg: (value: number) => `${tenths(value)} kg`,
	kgUnit: "kg",
	cm: (value: number) => `${plain(value)} cm`,
	tenths,
	percent: (value: number) => `${tenths(value)}%`,
	wholePercent: (value: number) => `${whole(value)}%`,
	kcal: (value: number) => `${whole(value)} kcal`,
	wholeKg: (value: number) => `${whole(value)} kg`,
	bpm: (value: number) => `${whole(value)} bpm`,
	level: whole,
	index: tenths,
	tick: plain,
	ohm: (value: number) => `${tenths(value)} Ω`,
	share: (percent: number, mass: number) => `${tenths(percent)}% · ${tenths(mass)} kg`,

	// Days and times.
	when: (at: EpochMs, now: EpochMs) => {
		const ago = daysAgo(at, now);
		if (ago === "now") return "Just now";
		if (ago.unit === "day" && ago.count === 0) return "Today";
		if (ago.unit === "day" && ago.count === 1) return "Yesterday";
		return `${counted(ago.count, ago.unit)} ago`;
	},
	day,
	time,
	dayAndTime,
	/** Today the time is enough, and later the day. */
	timeOrDay: (at: EpochMs, now: EpochMs) => [time(at), `Yesterday, ${time(at)}`][daysBetween(at, now)] ?? day(at),
	toTheSecond,
	month,
	year,
	date,
	monthName,

	// The trend, said.
	never: "No weigh\u2011ins yet",
	first: "First weigh-in",
	longAgo: "It's been a while",
	notThen: "No weigh-ins in this period",
	back: (count: number, unit: SpanUnit) => `Back after ${span(count, unit)}`,
	few: (count: number) => `${counted(count, "weigh-in")} so far`,
	steady: (count: number, unit: SpanUnit) => `Steady for ${span(count, unit)}`,
	moved: (by: number, value: Unit, count: number, unit: SpanUnit) =>
		`${by < 0 ? "Down" : "Up"} ${amount(Math.abs(by), value)} in ${span(count, unit)}`,
	range: "How far back",
	rangeMonth: "Month",
	rangeQuarter: "3 months",
	rangeYear: "Year",
	rangeAll: "All",
	weightChart: (name: string, said: string) => `${name}'s weight. ${said}`,
	valueChart: (value: string, said: string) => `${value}. ${said}`,

	// The two tabs.
	tabs: "Whose weigh-ins",
	me: "Me",
	family: "Family",
	familyAsks: "Family, a weigh-in is waiting",
	you: "You",
	whichIsYou: "Which one is you?",
	newHere: "I'm new here",
	notHere: "I don't weigh myself here",
	startWithYou: "Let's start with you",
	startWithYouText: "A few details, and the scale can tell you more than your weight.",
	addMe: "Add me",

	// A person's page.
	changePerson: (name: string) => `Change ${name}`,
	barefootFirst: "Step on barefoot to see more than your weight.",
	barefootNext: "Weight only. Go barefoot to see fat, muscle and water.",
	weighIns: (count: number) => counted(count, "weigh-in"),
	showOlder: "Show older",
	onlyWeight: "Weight only",

	// Someone steps on.
	steppedOn: (name: string) => `${name} just stepped on`,
	someoneSteppedOn: "Someone just stepped on",
	whose: "Whose is it?",
	whoseIs: (kg: number) => `Whose is ${tenths(kg)} kg?`,
	itsMe: "It's me",
	itsThem: (name: string) => `It's ${name}`,
	someoneElse: "Someone else",
	moreAsked: (count: number) => `${plain(count)} more after this`,
	openWeighIn: (kg: number) => `See this weigh-in, ${tenths(kg)} kg`,
	notWeighed: "No weigh-in yet",
	someoneNew: "Someone new",
	nobodys: "Nobody's yet",
	changeWhose: (name: string) => `${name}. Change whose it is`,
	delete: "Delete",
	deleteWeighIn: (kg: number) => `Delete ${tenths(kg)} kg?`,
	weighInGone: "This weigh-in was already deleted.",
	weighInGiven: "Someone else has just said whose this is.",

	// A guest.
	seeBodyValues: "See body values",
	notSaved: "What you enter here isn't saved.",
	age: "Age",
	years: plain,
	keepAsNew: "Keep as someone new",
	needsBareFeet: "Weight only. Body values need bare feet.",

	// People.
	addSomeone: "Add someone",
	whoIsIt: "Who is it?",
	withoutAccount: "Someone without an account",
	details: "Details",
	name: "Name",
	color: "Color",
	colorName: (color: number) => COLORS[color - 1] ?? "",
	sex: "Sex",
	female: "Female",
	male: "Male",
	bornOn: "Birth date",
	dayWheel: "Day",
	monthWheel: "Month",
	yearWheel: "Year",
	height: "Height",
	choose: "Choose",
	add: "Add",
	save: "Save",
	account: "Pi account",
	accountText: 'This page will be their "Me".',
	noAccount: "None",
	removeStart: "Remove…",
	remove: "Remove",
	removePerson: (name: string) => `Remove ${name}?`,
	removePersonText: (_name: string) => "This deletes their weigh-ins too.",
	personGone: "This person was already removed.",
	accountTaken: "This account is already someone here.",
	connected: "Already connected",
	moveAccount: (to: string) => `Move the account to ${to}?`,
	moveAccountText: (from: string) => `It's ${from}'s now.`,
	move: "Move",
	accountChanged: "Someone else has just changed this account.",
	noAccess: "This account can't open this page.",

	// The body.
	bodyValues: "Body values",
	bodyValuesThen: (at: EpochMs) => `Body values, ${day(at)}`,
	allValues: (count: number) => `All ${plain(count)} values`,
	fewerValues: "Fewer values",
	estimates: "Xiaomi's estimates, not medical values.",
	fat: "Fat",
	muscle: "Muscle",
	muscleNote: "All muscles, the heart too, with the water in them.",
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
	restingEnergy: "Energy at rest",
	restingEnergyNote: "What the body uses in a day, lying still.",
	bmi: "BMI",
	bmiNote: "Weight for height.",
	/** For a screen reader. `range`: from which weight to which. */
	bmiSaid: (bmi: number, name: string, range: string) => `BMI ${tenths(bmi)}: ${name}, ${range}`,
	underweight: "Underweight",
	healthyWeight: "Healthy",
	overweight: "Overweight",
	obese: "Obese",
	bmiRange: (from: number | undefined, to: number | undefined) => between(from, to, plain),
	kgRange: (from: number | undefined, to: number | undefined) => between(from, to, whole, "\u00a0kg"),
	pulse: "Pulse",
	idealWeight: "Ideal weight",
	idealWeightNote: "Xiaomi's, from height alone.",

	// Setting it up.
	notSetUp: "The scale isn't set up yet",
	setUp: "Set up the scale",
	setUpText: "It takes the scale's key and a small board that hears it.",
	start: "Start",
	needsAdmin: "An Admin can do it.",
	settingsForAdmins: "The key, the board and its packets are for Admins.",
	stepDone: "Done",
	boardStep: "A board near the scale",
	boardText:
		"The scale sends what it measures by Bluetooth. A small ESP32 board near it hears that and passes it on to Pi over Wi-Fi.",
	boardLink: "How to make one",
	keyStep: "The scale's key",
	keyText:
		"The scale encrypts what it sends. Add it to the Xiaomi Home app, then read its key from your Xiaomi account with this tool. There it is called BLE KEY.",
	keyLink: "Xiaomi Cloud Tokens Extractor",
	key: "Key",
	keyHint: "32 digits and letters",
	keyEntered: "Entered",
	keyHidden: "It is kept encrypted and never shown again.",
	replaceKey: "Replace",
	notAKey: "A key has 32 digits and letters from A to F.",
	secretStep: "The board's secret",
	secretText: "Pi knows your board by it. Put it into the board's secrets.yaml, with your Pi's address.",
	makeSecret: "Make secret",
	secretOnce: "Copy it now. It is shown only this once.",
	copySecret: "Copy secret",
	copied: "Copied",
	replaceSecret: "Replace…",
	replaceSecretTitle: "Replace the board's secret?",
	replaceSecretText: "The board isn't heard until it has the new one.",
	replace: "Replace",
	heardStep: "First signal",
	heardText: "Power the board and step on the scale.",
	/** Others say so: its clock is set again then. */
	newBatteries: "New batteries in the scale? Open the Xiaomi Home app near it once.",
	heardNever: "Waiting for the board…",
	heardLast: (at: EpochMs) => `Last heard ${toTheSecond(at)}`,
	ready: "The scale is ready.",
	toFamily: "Open Family",
	noKeyProblem: "The scale is heard. Now enter its key.",
	notOpenedProblem: "The key doesn't fit the scale. Weigh-ins aren't saved.",
	settings: "Settings",
	timeZone: "Time zone",
	city: "City",

	// What the board heard.
	packets: "Latest packets",
	heardWith: (at: EpochMs, rssi: number) => `${toTheSecond(at)} · ${plain(rssi)} dBm`,
	z250: (ohm: number) => `Impedance at 250 kHz: ${tenths(ohm)} Ω`,
	steppedOff: "Stepped off",
	ofWeighIn: (at: EpochMs, slot: number) => `The scale's time: ${toTheSecond(at)}, profile ${slot}`,
	malformed: "Not a Xiaomi packet, or cut short",
	noKey: "The key isn't entered",
	notOpened: "Another scale's, or the key is wrong",
	unknownContent: "Unknown content",
};
