// Each of the last packets the board heard, folded: what it says, or why it can't be read.
import { Button, InlineCode, ProgressiveDisclosure, Stack, Text } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { ReadPacket } from "../packet.ts";
import styles from "./packets.module.css";

export function PacketList({ packets }: { readonly packets: readonly ReadPacket[] }) {
	const { t } = useMessages(messages);
	return (
		<ProgressiveDisclosure.Root>
			<ProgressiveDisclosure.Trigger data-health-details="" render={<Button hierarchy="secondary" />}>
				{t("packets")}
			</ProgressiveDisclosure.Trigger>
			<ProgressiveDisclosure.Panel>
				<Stack align="stretch" gap="small">
					<ol className={styles.packets}>
						{packets.map((packet) => (
							<PacketLine key={`${packet.address}/${packet.data}`} packet={packet} />
						))}
					</ol>
				</Stack>
			</ProgressiveDisclosure.Panel>
		</ProgressiveDisclosure.Root>
	);
}

function PacketLine({ packet: { address, data, rssi, heardAt, reading } }: { readonly packet: ReadPacket }) {
	const { t } = useMessages(messages);
	return (
		<li data-health-packet={reading.kind}>
			<Text>{useSaid(reading)}</Text>
			{"scaleTime" in reading ? (
				<Text className={styles.quiet}>{t("ofWeighIn", reading.scaleTime, reading.slot)}</Text>
			) : null}
			<Text className={styles.quiet}>{t("heardWith", heardAt, rssi)}</Text>
			<InlineCode className={styles.raw}>{`${address} ${data}`}</InlineCode>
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
			return t("z250", reading.z250 / 10);
		case "steppedOff":
			return t("steppedOff");
		case "unreadable":
			return t(reading.why);
	}
}
