// The line on top of the family's page: the switch between the reader's own page and everyone's, or on a family member's
// page the way back and whose it is.
import { ChevronLeftIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import { Switch } from "../../ui/switch.tsx";
import styles from "./top-bar.module.css";

type Tab = "me" | "family";

type TabsProps = {
	readonly family: Family;
	readonly current: Tab;
	/** A weigh-in waits for an answer. */
	readonly asks: boolean;
	readonly onGo: (tab: Tab) => void;
};

export function Tabs({ family: { me, account }, current, asks, onGo }: TabsProps) {
	const { t } = useMessages(messages);
	return (
		<Switch
			isPages
			label={t("tabs")}
			name="tab"
			onChange={onGo}
			options={[
				{
					value: "me",
					label: (
						<>
							<Face color={me?.color} name={account.name} size="small" />
							{t("me")}
						</>
					),
				},
				{
					value: "family",
					label: asks ? (
						<span className={styles.asks} data-health-asks="">
							{t("family")}
						</span>
					) : (
						t("family")
					),
					spoken: asks ? t("familyAsks") : undefined,
				},
			]}
			value={current}
		/>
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
