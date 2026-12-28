// Says that a scale is heard whose packets the key doesn't open.
import { Notice } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { KeyProblem } from "../packet.ts";

type Props = {
	readonly problem: KeyProblem;
	/** Left out in the settings themselves. */
	readonly onSettings?: () => void;
};

export function KeyProblemNotice({ problem, onSettings }: Props) {
	const { t } = useMessages(messages);
	return (
		<Notice.Root data-miscale-problem={problem} live={false} semantic="warning">
			<Notice.Icon />
			<Notice.Title>{t(`${problem}Problem`)}</Notice.Title>
			{onSettings === undefined ? null : (
				<Notice.Actions>
					<Notice.Action onClick={onSettings}>{t("settings")}</Notice.Action>
				</Notice.Actions>
			)}
		</Notice.Root>
	);
}
