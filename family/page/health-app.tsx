// Family Health as an app of Pi: the family's page, or its settings, with nothing else around it. Opened without a family
// it goes to the reader's.
import { Text } from "@earendil-works/elanor-react";
import {
	AppCannotShow,
	type AppProps,
	ErrorLine,
	HostedView,
	Settings,
	type Target,
	useLinks,
	useLocate,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect } from "react";
import { messages } from "../../messages.ts";
import { FamilyKind, HealthApp } from "../family.ts";
import type { AppSpot } from "./app-route.ts";
import styles from "./health-app.module.css";
import { useMyFamily } from "./use-my-family.ts";

type Props = AppProps<AppSpot>;

export const HealthAppView = (props: Props) => (
	<div className={styles.app}>
		<Main {...props} />
	</div>
);

function Main({ path, focus, route }: Props) {
	if (route.value === "settings" && (focus?.kind === "thing" || focus?.kind === "workspace"))
		return <Settings key={focus.kind === "thing" ? focus.thing : focus.workspace} target={focus} />;
	const isAtPi = focus?.kind === "workspace" && path.length === 1;
	return focus === null || isAtPi ? <ToFamily /> : <Focused focus={focus} route={route} />;
}

/** On to the family, which is the page's address then. */
function ToFamily() {
	const { t } = useMessages(messages);
	const { found, error } = useMyFamily();
	const links = useLinks();
	useEffect(() => {
		// In place of this entry, so that Back leaves the app.
		if (found) links.replace({ kind: "thing", ...found }, { kind: "app", app: HealthApp });
	}, [links, found]);
	if (found !== null) return <ErrorLine text={error} />;
	return (
		<Text data-health-no-family="" render={<p />}>
			{t("noFamily")}
		</Text>
	);
}

function Focused({ focus, route }: { readonly focus: Target; readonly route: Props["route"] }) {
	const located = useLocate(focus);
	if (located.kind === "loading") return null;
	if (located.kind === "ready" && !("kind" in located.row && located.row.kind === FamilyKind.name))
		return <AppCannotShow app={HealthApp} target={focus} />;
	return (
		<HostedView
			onPiece={(piece, how) => (how === "push" ? route.go("family", piece) : route.replace("family", piece))}
			piece={route.inner}
			target={focus}
		/>
	);
}
