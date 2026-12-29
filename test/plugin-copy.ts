// The plugin as a Pi loads it in a test: a copy without its development packages, as a Pi refuses a folder that holds a Pi.
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

let copy: string | undefined;

/** Its folder: made at the first call, gone when the tests end. */
export function pluginCopy(): string {
	if (copy !== undefined) return copy;
	const made = mkdtempSync(join(tmpdir(), "pi-roam-health-plugin-"));
	const from = fileURLToPath(new URL("../", import.meta.url));
	const leftOut = ["node_modules", "board", "phone", ".git"].map((name) => join(from, name));
	cpSync(from, made, { recursive: true, filter: (path) => !leftOut.includes(path) });
	process.on("exit", () => rmSync(made, { recursive: true, force: true }));
	copy = made;
	return made;
}
