// The texts people read, in each language. Pi's own language setting picks one.
import { en } from "./messages/en.ts";
import { ru } from "./messages/ru.ts";
import { uz } from "./messages/uz.ts";
import { healthPlugin } from "./plugin.ts";

export const messages = healthPlugin.messages({ en, ru, uz });
