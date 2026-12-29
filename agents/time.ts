// Days and times as agents get them: ISO, with the offset, in one time zone that every answer names. It is the Pi's own,
// as the server knows no reader's.
import { type EpochMs, epochOf, invalid, str } from "@earendil-works/pi-roam/v1";

/** `2026-07-14` */
export const Day = str({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" });

export const pisTimeZone = () => Temporal.Now.timeZoneId();

const at = (time: EpochMs, timeZone: string) =>
	Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(timeZone);

/** `2026-07-14T07:42+05:00` */
export const momentOf = (time: EpochMs, timeZone: string): string =>
	at(time, timeZone).toString({ smallestUnit: "minute", timeZoneName: "never" });

export const dayOf = (time: EpochMs, timeZone: string): Temporal.PlainDate => at(time, timeZone).toPlainDate();

/** When `day` starts, which isn't midnight everywhere. */
export const startOfDay = (day: Temporal.PlainDate, timeZone: string): EpochMs =>
	epochOf(day.toZonedDateTime(timeZone).epochMilliseconds);

/** `text` as a day; refused where the calendar has none such. */
export function dayFrom(text: string): Temporal.PlainDate {
	try {
		return Temporal.PlainDate.from(text, { overflow: "reject" });
	} catch {
		throw invalid("args", `health: ${text} is no day of the calendar: give one as 2026-07-14`);
	}
}
