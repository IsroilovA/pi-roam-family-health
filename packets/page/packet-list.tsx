// Each of the last packets the board heard, folded: what it says, or why it can't be read.
import { Button, InlineCode, ProgressiveDisclosure, Stack, Text } from "@earendil-works/elanor-react";
import { RowHeading, RowNote, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { ReadPacket } from "../packet.ts";
import styles from "./packets.module.css";

export function PacketList({ packets }: { readonly packets: readonly ReadPacket[] }) {
	const { t } = useMessages(messages);
	return (
		<ProgressiveDisclosure.Root>
			<ProgressiveDisclosure.Trigger data-miscale-details="" render={<Button hierarchy="tertiary" />}>
				{t("details")}
			</ProgressiveDisclosure.Trigger>
			<ProgressiveDisclosure.Panel>
				<Stack align="stretch" gap="small">
					<RowHeading>{t("packets")}</RowHeading>
					{packets.length === 0 ? (
						<RowNote>{t("noPackets")}</RowNote>
					) : (
						<ol className={styles.packets}>
							{packets.map((read) => (
								<PacketLine key={`${read.packet.address}/${read.packet.data}`} read={read} />
							))}
						</ol>
					)}
				</Stack>
			</ProgressiveDisclosure.Panel>
		</ProgressiveDisclosure.Root>
	);
}

function PacketLine({ read: { packet, reading } }: { readonly read: ReadPacket }) {
	const { t } = useMessages(messages);
	return (
		<li data-miscale-packet={reading.kind}>
			<Text>{useSaid(reading)}</Text>
			{"scaleTime" in reading ? (
				<Text className={styles.quiet}>{t("ofWeighIn", reading.scaleTime, reading.slot)}</Text>
			) : null}
			<Text className={styles.quiet}>{t("heardWith", packet.heardAt, packet.rssi)}</Text>
			<InlineCode className={styles.raw}>{`${packet.address} ${packet.data}`}</InlineCode>
		</li>
	);
}

/** What a packet says, in one line. */
function useSaid(reading: ReadPacket["reading"]): string {
	const { t } = useMessages(messages);
	switch (reading.kind) {
		case "weight": {
			const { weight, pulse, z50 } = reading;
			const said = [t("kg", weight / 10)];
			if (pulse !== null) said.push(t("bpm", pulse));
			if (z50 !== null) said.push(t("ohm", z50 / 10));
			return said.join(" · ");
		}
		case "secondImpedance":
			return `${t("z250")}: ${t("ohm", reading.z250 / 10)}`;
		case "steppedOff":
		case "idle":
			return t(reading.kind);
		case "unreadable":
			return t(reading.why);
	}
}
