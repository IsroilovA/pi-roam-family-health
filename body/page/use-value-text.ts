// A body value in the reader's words.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import { messages } from "../../messages.ts";
import type { Body, Value } from "../values.ts";

export type ValueText = {
	/** With its mass where it is a share. The body has the value. */
	readonly whole: (value: Value, body: Body) => string;
	/** One number of it, as in a chart. */
	readonly plain: (value: Value, number: number) => string;
};

export function useValueText(): ValueText {
	const { t } = useMessages(messages);
	return useMemo(() => {
		const plain = ({ unit }: Value, number: number) => t(unit, number);
		return {
			plain,
			whole: (value, body) => {
				const number = value.of(body) ?? 0;
				return value.mass === undefined ? plain(value, number) : t("share", number, value.mass(body));
			},
		};
	}, [t]);
}
