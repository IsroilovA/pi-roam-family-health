// A length of time as it is said: 3 months.
export type SpanUnit = "day" | "week" | "month" | "year";
export type Span = { readonly count: number; readonly unit: SpanUnit };

export function spanOf(days: number): Span {
	if (days < 14) return { count: days, unit: "day" };
	if (days < 60) return { count: Math.round(days / 7), unit: "week" };
	const months = Math.round(days / 30.44);
	if (months < 24) return { count: months, unit: "month" };
	return { count: Math.round(days / 365.25), unit: "year" };
}
