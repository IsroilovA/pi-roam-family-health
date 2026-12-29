// The line on top of the family's page: its two tabs, or on a family member's page the way back and whose it is; and the
// pencil where there is something to change.
import { ChevronLeftIcon, EditIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Person, PersonId } from "../../people/person.ts";
import styles from "./family.module.css";

type TabsProps = {
	readonly current: "me" | "family";
	/** A weigh-in waits for an answer. */
	readonly asks: boolean;
	readonly onMe: () => void;
	readonly onFamily: () => void;
};

export function Tabs({ current, asks, onMe, onFamily }: TabsProps) {
	const { t } = useMessages(messages);
	return (
		<nav aria-label={t("tabs")} className={styles.tabs}>
			<button aria-current={current === "me" ? "page" : undefined} data-health-tab="me" onClick={onMe} type="button">
				{t("me")}
			</button>
			<button
				aria-current={current === "family" ? "page" : undefined}
				aria-label={asks ? t("familyAsks") : undefined}
				data-health-asks={asks ? "" : undefined}
				data-health-tab="family"
				onClick={onFamily}
				type="button"
			>
				{t("family")}
			</button>
		</nav>
	);
}

export function BackTo({ person, onBack }: { readonly person: Person; readonly onBack: () => void }) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.whose}>
			<button aria-label={t("family")} data-health-back="" onClick={onBack} type="button">
				<ChevronLeftIcon />
			</button>
			<Face color={person.color} name={person.name} />
			<h1>{person.name}</h1>
		</div>
	);
}

type BarProps = {
	readonly children: ReactNode;
	/** Whose page it is, and what their pencil does, where the reader has one. */
	readonly person?: Person;
	readonly onEdit?: ((person: PersonId) => void) | undefined;
};

export function TopBar({ children, person, onEdit }: BarProps) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.bar}>
			{children}
			{person === undefined || onEdit === undefined ? null : (
				<button
					aria-label={t("changePerson", person.name)}
					className={styles.edit}
					data-health-edit-person=""
					onClick={() => onEdit(person.person)}
					type="button"
				>
					<EditIcon />
				</button>
			)}
		</div>
	);
}
