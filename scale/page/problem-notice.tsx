// Says that a scale is heard and the key doesn't open what it sends.
import { Notice } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { ReadPacket, ScaleId } from "../scale.ts";

type Props = {
	readonly packets: readonly ReadPacket[];
	/** Left out in the settings themselves. */
	readonly settingsOf?: { readonly workspace: WorkspaceId; readonly thing: ScaleId };
};

export function ProblemNotice({ packets, settingsOf }: Props) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const problem = keyProblem(packets);
	if (problem === undefined) return null;
	return (
		<Notice.Root data-miscale-problem={problem} live={false} semantic="warning">
			<Notice.Icon />
			<Notice.Title>{t(`${problem}Problem`)}</Notice.Title>
			{settingsOf === undefined ? null : (
				<Notice.Actions>
					<Notice.Action onClick={() => links.open({ kind: "thing", ...settingsOf }, { kind: "settings" })}>
						{t("openSettings")}
					</Notice.Action>
				</Notice.Actions>
			)}
		</Notice.Root>
	);
}

/** None once the key opened a packet: the others are a neighbor's. */
function keyProblem(packets: readonly ReadPacket[]): "noKey" | "notOpened" | undefined {
	if (packets.some(({ reading }) => "scaleTime" in reading)) return undefined;
	for (const { reading } of packets)
		if (reading.kind === "unreadable" && (reading.why === "noKey" || reading.why === "notOpened")) return reading.why;
	return undefined;
}
