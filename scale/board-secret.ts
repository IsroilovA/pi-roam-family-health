// The secret a board proves with that it is one's own. Only its hash is kept, so nobody can read it out of the Pi.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const newBoardSecret = (): string => randomBytes(32).toString("base64url");

/** Unsalted and quick, which a secret this long and random allows. */
export const hashOf = (secret: string): string => createHash("sha256").update(secret).digest("hex");

/** Takes as long wherever the two differ. */
export const isSameHash = (a: string, b: string): boolean =>
	a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
