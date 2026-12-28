// Copies the plugin without its development packages: a Pi refuses a plugin folder that holds a Pi itself.
import { cpSync } from "node:fs";
import { join } from "node:path";

export function copyPlugin(from: string, to: string): void {
	const leftOut = ["node_modules", "board", ".git", ".design"].map((name) => join(from, name));
	cpSync(from, to, { recursive: true, filter: (path) => !leftOut.includes(path) });
}
