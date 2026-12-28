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
	participant,
	str,
	union,
	viewer,
	whileFollowed,
} from "@earendil-works/pi-roam/v1";
import { messages } from "../messages.ts";
import { Connection, NewPerson, Person, PersonChange, PersonId } from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { Heard, KeyProblem } from "../scale/packet.ts";
import { OwnedWeighIn, WeighIn, WeighInId, Whose } from "../weigh-ins/weigh-in.ts";

export const FamilyKind = healthPlugin.thing("family", {
	version: 1,
	make: { atLeast: editor, for: "people" },
	state: {
		/** In the order they were added. A person's weigh-ins are `History`'s, and who they could be `Accounts`'. */
		people: arr(Person),
		latest: union([OwnedWeighIn, nul()]),
		/** The weigh-ins people have still to say the person of, the latest first. */
		asked: listOf(WeighIn),
		/** The key and the board's secret are there. */
		isSetUp: bool(),
		hasKey: bool(),
		hasBoardSecret: bool(),
		keyProblem: union([KeyProblem, nul()]),
		/** Every packet, for the settings alone. `null`: they aren't read yet. */
		heard: whileFollowed(union([Heard, nul()])),
	},
	methods: {
		addPerson: method(NewPerson, PersonId),
		changePerson: method(obj({ person: PersonId, change: PersonChange })),
		connectPerson: method(Connection),
		/** Their weigh-ins go too. */
		removePerson: method(obj({ person: PersonId })),
		/** `was`: whose it was for whoever says so; refused where someone else was quicker. */
		giveWeighIn: method(obj({ weighIn: WeighInId, was: Whose, person: PersonId })),
		deleteWeighIn: method(obj({ weighIn: WeighInId, was: Whose })),
		/** Replaces the bind key, 32 hex digits. Nothing gives it back. */
		setKey: method(obj({ key: str({ max: 100 }) })),
		/** Answers a new secret for the board, this once. The one before stops working. */
		makeBoardSecret: method(obj({}), str()),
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
			gives: ["read", "addPerson", "changePerson", "connectPerson", "removePerson", "giveWeighIn", "deleteWeighIn"],
			atLeast: participant,
		},
		/** For Admins alone: the key, the board's secret and everything the board hears. */
		setUp: {
			label: messages.message("tickSetUp"),
			for: "people",
			gives: ["read", "hasKey", "hasBoardSecret", "keyProblem", "heard", "setKey", "makeBoardSecret"],
			atLeast: admin,
		},
	},
});

export type FamilyId = IdOf<typeof FamilyKind>;
export const FamilyId = str<FamilyId>();

export const FamilyView = healthPlugin.view("family");

/** Every family a person is let in on, wherever it is, the first one made first. */
export const Families = healthPlugin.selection("families", {
	kinds: [FamilyKind],
	depth: "below",
	sort: [{ by: "madeAt", dir: "asc" }],
});
