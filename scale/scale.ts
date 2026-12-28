// The scale: what it is on every host, and who may do what with it. Everyone let in on it sees everyone's weigh-ins, on
// purpose: it is one family's.
import {
	bool,
	editor,
	type IdOf,
	int,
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
import { Heard, KeyProblem } from "../packets/packet.ts";
import { NewPerson, Person, PersonChange, PersonId } from "../people/person.ts";
import { miscalePlugin } from "../plugin.ts";
import { OwnedWeighIn, WeighIn, WeighInId, Whose } from "../weigh-ins/weigh-in.ts";

export const ScaleKind = miscalePlugin.thing("scale", {
	version: 1,
	make: { atLeast: editor, for: "people" },
	state: {
		/** In the order they were added. A person's weigh-ins are `History`'s. */
		people: listOf(Person),
		latest: union([OwnedWeighIn, nul()]),
		/** The latest weigh-in nobody has said the person of, and how many more there are. */
		asked: obj({ weighIn: union([WeighIn, nul()]), more: int() }),
		hasKey: bool(),
		hasBoardSecret: bool(),
		keyProblem: union([KeyProblem, nul()]),
		/** Every packet, for the settings alone. `null`: they aren't read yet. */
		heard: whileFollowed(union([Heard, nul()])),
	},
	methods: {
		addPerson: method(NewPerson, PersonId),
		changePerson: method(obj({ person: PersonId, change: PersonChange })),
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
			gives: ["people", "latest", "asked", "hasKey", "hasBoardSecret", "keyProblem", "heard"],
			atLeast: viewer,
		},
		/** For everyone in the family: whoever stands in front of the scale says whose a weigh-in is. */
		correct: {
			label: messages.message("tickCorrect"),
			for: "people",
			gives: ["read", "addPerson", "changePerson", "removePerson", "giveWeighIn", "deleteWeighIn"],
			atLeast: participant,
		},
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: ["read", "setKey", "makeBoardSecret"],
			atLeast: editor,
		},
	},
});

export type ScaleId = IdOf<typeof ScaleKind>;
export const ScaleId = str<ScaleId>();

export const ScaleView = miscalePlugin.view("scale");

/** Every scale a person is let in on, wherever it is, the first one made first. */
export const Scales = miscalePlugin.selection("scales", {
	kinds: [ScaleKind],
	depth: "below",
	sort: [{ by: "madeAt", dir: "asc" }],
});
