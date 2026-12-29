// Numbers and times in the reader's locale, the same way in every language.
import { type EpochMs, formatNumber, formatTime } from "@earendil-works/pi-roam/v1";
import { type Span, spanOf } from "../trend/span.ts";

export const tenths = (value: number) => formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const whole = (value: number) => formatNumber(value, { maximumFractionDigits: 0 });
export const plain = (value: number) => formatNumber(value);

const isThisYear = (at: EpochMs) => new Date(at).getFullYear() === new Date().getFullYear();
export const day = (at: EpochMs) =>
	formatTime(at, { month: "short", day: "numeric", ...(isThisYear(at) ? {} : { year: "numeric" }) });
export const time = (at: EpochMs) => formatTime(at, { hour: "numeric", minute: "2-digit" });
export const dayAndTime = (at: EpochMs) =>
	formatTime(at, {
		weekday: "short",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
		...(isThisYear(at) ? {} : { year: "numeric" }),
	});
export const toTheSecond = (at: EpochMs) => formatTime(at, { dateStyle: "medium", timeStyle: "medium" });
export const month = (at: EpochMs) => formatTime(at, { month: "short" });
export const year = (at: EpochMs) => formatTime(at, { year: "numeric" });
/** `2026-01-15` as a day people read. Noon, so no time zone makes it another day. */
export const date = (isoDay: string) =>
	formatTime(new Date(`${isoDay}T12:00`), { day: "numeric", month: "long", year: "numeric" });
export const monthName = (index: number) => formatTime(new Date(2024, index, 15), { month: "short" });

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

/** How long ago a day was, for a sentence: `0 day` is today. */
export function daysAgo(at: EpochMs, now: EpochMs): "now" | Span {
	if (now - at < 5 * 60_000) return "now";
	return spanOf(daysBetween(at, now));
}

/** By midnights: 0 is the same day. */
export const daysBetween = (at: EpochMs, now: EpochMs) =>
	Math.max(0, Math.round((midnight(now) - midnight(at)) / 86_400_000));
