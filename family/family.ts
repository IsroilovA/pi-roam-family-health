// A family: its people and what is known of their health, on every host, and who may do what with it. Everyone let in on
// it sees everyone, on purpose. It has one scale.
import {
	admin,
	arr,
	bool,
	editor,
	type IdOf,
	listOf,
	method,
	nul,
	obj,
	opt,
	participant,
	Server,
	type Static,
	str,
	union,
	viewer,
	WorkspaceId,
	whileFollowed,
} from "@earendil-works/pi-roam/v1";
import { ASKED_ESTIMATE, Estimate } from "../agents/estimate.ts";
import { ASKED_HISTORY, HistoryAnswer } from "../agents/history.ts";
import { Overview } from "../agents/overview.ts";
import { messages } from "../messages.ts";
import { Account, Connection, NEW_PERSON, Person, PersonChange, PersonId } from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { KeyProblem, ReadPacket } from "../scale/packet.ts";
import { SEEN, SeenWeighIn, WeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";

export const FamilyKind = healthPlugin.thing("family", {
	version: 1,
	make: { atLeast: editor, for: "people" },
	state: {
		/** In the order they were added. A person's weigh-ins are `History`'s. */
		people: arr(Person),
		latest: union([WeighIn, nul()]),
		/** The weigh-ins people have still to say the person of, the latest first. */
		asked: listOf(WeighIn),
		/** The key and the board's secret are there. */
		isSetUp: bool(),
		hasKey: bool(),
		hasBoardSecret: bool(),
		keyProblem: union([KeyProblem, nul()]),
		/** Where the scale stands, as an IANA name. What the server works out by day goes by it. */
		timeZone: str(),
		/** The last packets of its board since Pi started, the latest first, for the settings alone. */
		packets: whileFollowed(arr(ReadPacket)),
	},
	methods: {
		/** The Pi accounts a person here could be: whoever may open the family, by name. */
		accounts: method(obj({}), arr(Account)),
		/** `gets`: the weigh-in they are added for, which is theirs then. */
		addPerson: method(obj({ ...NEW_PERSON, gets: opt(SeenWeighIn) }), PersonId),
		changePerson: method(obj({ person: PersonId, change: PersonChange })),
		connectPerson: method(Connection),
		/** Their weigh-ins go too. */
		removePerson: method(obj({ person: PersonId })),
		giveWeighIn: method(obj({ ...SEEN, person: PersonId })),
		deleteWeighIn: method(SeenWeighIn),
		/** Replaces the bind key, 32 hex digits. Nothing gives it back. `timeZone`: the browser's, taken with the first key. */
		setKey: method(obj({ key: str({ max: 100 }), timeZone: str({ max: 100 }) })),
		setTimeZone: method(obj({ timeZone: str({ max: 100 }) })),
		/** Answers a new secret for the board, this once. The one before stops working. */
		makeBoardSecret: method(obj({}), str()),
		/** Everyone at a glance, for agents. */
		overview: method(obj({}), Overview),
		/** A person's weigh-ins, or their averages, for agents. */
		history: method(obj(ASKED_HISTORY), HistoryAnswer),
		/** A guest's body values, for agents. Saves nothing. */
		estimate: method(obj(ASKED_ESTIMATE), Estimate),
		/** For agents, who may delete no other. */
		deleteUnassigned: method(obj({ weighIn: WeighInId })),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			for: "people",
			gives: ["people", "latest", "asked", "isSetUp"],
			atLeast: viewer,
		},
		/** For everyone in the family: whoever stands in front of the scale says whose a weigh-in is. */
		correct: {
			label: messages.message("tickCorrect"),
			for: "people",
			gives: ["read", "accounts", "addPerson", "changePerson", "connectPerson", "giveWeighIn", "deleteWeighIn"],
			atLeast: participant,
		},
		/** For Admins alone: all of a person's weigh-ins go with them, for good. */
		remove: {
			label: messages.message("tickRemove"),
			for: "people",
			gives: ["read", "removePerson"],
			atLeast: admin,
		},
		/** For Admins alone: the key, the board's secret and everything the board hears. */
		setUp: {
			label: messages.message("tickSetUp"),
			for: "people",
			gives: [
				"read",
				"hasKey",
				"hasBoardSecret",
				"keyProblem",
				"packets",
				"timeZone",
				"setKey",
				"setTimeZone",
				"makeBoardSecret",
			],
			atLeast: admin,
		},
		/** All an agent has, whatever its role: everything else here is for people. A session's agents are Participants. */
		use: {
			label: messages.message("tickUse"),
			for: "agents",
			gives: ["overview", "history", "estimate", "giveWeighIn", "deleteUnassigned"],
			atLeast: participant,
		},
	},
});

export type FamilyId = IdOf<typeof FamilyKind>;
export const FamilyId = str<FamilyId>();

export const FamilyView = healthPlugin.view("family");

/** Pi's app that shows a family with nothing around it. */
export const HealthApp = healthPlugin.app("app");

/** Every family, wherever it is, the first one made first. */
export const Families = healthPlugin.selection("families", {
	kinds: [FamilyKind],
	depth: "below",
	sort: [{ by: "madeAt", dir: "asc" }],
});

export const FamilyPlace = obj({ workspace: WorkspaceId, thing: FamilyId });
export type FamilyPlace = Static<typeof FamilyPlace>;

/**
 * The family the app opens. The page can't list `Families` for it: Pi gives that to those with a role at Pi alone, and
 * not to someone let in on their family alone.
 */
export const MyFamily = healthPlugin.remote("my-family", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		/** The first one made of those the caller may open. */
		find: method(obj({}), union([FamilyPlace, nul()])),
	},
});
