// Numbers and times in Uzbek. Browsers leave Uzbek out of what they can format: they would write «1986 M04 12».
import type { EpochMs } from "@earendil-works/pi-roam/v1";

const MONTHS = "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(" ");
/** Not the first three letters: iyun and iyul would be the same. */
const SHORT_MONTHS = "yan fev mar apr may iyn iyl avg sen okt noy dek".split(" ");
const WEEKDAYS = ["yak", "dush", "sesh", "chor", "pay", "jum", "shan"];

/** As in Russian, which browsers know: a comma, and spaces between thousands. */
const formatted = (options: Intl.NumberFormatOptions) => {
	const format = new Intl.NumberFormat("ru", options);
	return (value: number) => format.format(value);
};
export const tenths = formatted({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const whole = formatted({ maximumFractionDigits: 0 });
export const plain = formatted({});

const two = (value: number) => String(value).padStart(2, "0");
export const monthName = (index: number) => SHORT_MONTHS[index] ?? "";
export const month = (at: EpochMs) => monthName(new Date(at).getMonth());
export const year = (at: EpochMs) => String(new Date(at).getFullYear());
export const day = (at: EpochMs) => {
	const on = new Date(at);
	const short = `${on.getDate()}-${month(at)}`;
	return on.getFullYear() === new Date().getFullYear() ? short : `${short} ${year(at)}`;
};
export const time = (at: EpochMs) => {
	const on = new Date(at);
	return `${two(on.getHours())}:${two(on.getMinutes())}`;
};
export const dayAndTime = (at: EpochMs) => `${WEEKDAYS[new Date(at).getDay()]}, ${day(at)}, ${time(at)}`;
export const toTheSecond = (at: EpochMs) => `${day(at)}, ${time(at)}:${two(new Date(at).getSeconds())}`;
/** `2026-01-15` as a day people read. */
export const date = (isoDay: string) => {
	const [y, m, d] = isoDay.split("-").map(Number);
	// With hyphens that don't break a line.
	return `${y}\u2011yil ${d}\u2011${MONTHS[(m ?? 1) - 1]}`;
};
