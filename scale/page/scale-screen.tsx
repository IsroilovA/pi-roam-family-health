// The scale's page: the family, or one person of it.
import { type ThingViewProps, useLinks } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useMemo } from "react";
import type { Family } from "../../people/page/family.ts";
import { PersonScreen } from "../../people/page/person-screen.tsx";
import type { PersonId } from "../../people/person.ts";
import { useNow } from "../../trend/page/use-now.ts";
import type { ScaleKind } from "../scale.ts";
import { FamilyScreen } from "./family-screen.tsx";
import styles from "./scale.module.css";

export const SCALE_READ = ["people", "latest", "asked", "hasKey", "hasBoardSecret", "keyProblem"] as const;

type Props = ThingViewProps<typeof ScaleKind, typeof SCALE_READ, PersonId | null>;

export function ScaleScreen({ workspace, thing: scale, held, route }: Props) {
	const { latest, asked, hasKey, hasBoardSecret, keyProblem } = held.data;
	const people = held.data.people.rows;
	const { correct } = held.can;
	const family = useMemo((): Family => ({ workspace, scale, people, correct }), [workspace, scale, people, correct]);
	const now = useNow();
	const links = useLinks();
	const person = people.find((one) => one.person === route.value);
	const isGone = route.value !== null && person === undefined;
	useEffect(() => {
		if (isGone) route.replace(null);
	}, [isGone, route]);
	return (
		<div className={styles.view}>
			{person !== undefined ? (
				<PersonScreen family={family} key={person.person} now={now} onBack={() => route.go(null)} person={person} />
			) : (
				<FamilyScreen
					asked={asked}
					family={family}
					isSetUp={hasKey && hasBoardSecret}
					keyProblem={keyProblem}
					latest={latest}
					now={now}
					onPerson={route.go}
					onSettings={() => links.open({ kind: "thing", workspace, thing: scale }, { kind: "settings" })}
				/>
			)}
		</div>
	);
}
