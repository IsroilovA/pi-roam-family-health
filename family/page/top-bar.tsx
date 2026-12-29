// The line on top of the family's page: the switch between the reader's own page and everyone's, or on a family member's
// page the way back and whose it is.
import { ChevronLeftIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import styles from "./top-bar.module.css";

type SwitchProps = {
	readonly family: Family;
	readonly current: "me" | "family";
	/** A weigh-in waits for an answer. */
	readonly asks: boolean;
	readonly onMe: () => void;
	readonly onFamily: () => void;
};

export function Switch({ family: { me, account }, current, asks, onMe, onFamily }: SwitchProps) {
	const { t } = useMessages(messages);
	const isCurrent = (one: "me" | "family") => (current === one ? "page" : undefined);
	return (
		<nav aria-label={t("tabs")} className={styles.switch} data-current={current}>
			<button aria-current={isCurrent("me")} data-health-tab="me" onClick={onMe} type="button">
				<Face color={me?.color} name={account.name} size="small" />
				{t("me")}
			</button>
			<button
				aria-current={isCurrent("family")}
				aria-label={asks ? t("familyAsks") : undefined}
				data-health-tab="family"
				onClick={onFamily}
				type="button"
			>
				<span data-health-asks={asks ? "" : undefined}>{t("family")}</span>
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

export const TopBar = ({ children }: { readonly children: ReactNode }) => <div className={styles.bar}>{children}</div>;
