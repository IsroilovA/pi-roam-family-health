// Family Health's logo, a person who is well, as an icon beside Pi's own: in their size, and in the text's color.
const STYLE = {
	display: "block",
	flex: "none",
	inlineSize: "var(--semantic-dimension-size-icon)",
	blockSize: "var(--semantic-dimension-size-icon)",
} as const;

export const HealthLogo = () => (
	<svg aria-hidden="true" fill="none" style={STYLE} viewBox="0 0 24 24">
		<circle cx="12" cy="5" fill="currentColor" r="2.7" />
		<path
			d="M4 6.5c.6 4 3.6 6 8 6s7.4-2 8-6M12 12.5V15m-3.6 6L12 15l3.6 6"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="2"
		/>
	</svg>
);
