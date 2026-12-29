// The time zone the scale stands in, as an IANA name: `Asia/Tashkent`. A server may stand anywhere, so days and times that
// are worked out there go by this one.

/** Before a scale is set up. */
export const NO_TIME_ZONE = "UTC";

export function isTimeZone(name: string): boolean {
	// An offset is taken too, but doesn't know summer time.
	if (!/^[A-Za-z]/.test(name)) return false;
	try {
		new Intl.DateTimeFormat("en", { timeZone: name });
		return true;
	} catch {
		return false;
	}
}

/** What people call it: `Tashkent`, and `Knox, Indiana`. */
export const cityOf = (timeZone: string) =>
	timeZone.replaceAll("_", " ").split("/").slice(1).reverse().join(", ") || timeZone;
