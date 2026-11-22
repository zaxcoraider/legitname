import type { Mood } from "../components/Scout";
import type { CheckResult } from "./types";

/** Scout's face for a result. Same rules as the Telegram bot. */
export function moodOf(r: CheckResult): Mood {
  if (r.status === "bad_query") return "normal";
  if (r.panic) return "alarmed";
  if (r.lookalikeOf) return "suspicious";
  if (r.status === "verified") return "happy";
  if (r.status === "not_linked" && r.handle) return "normal";
  return "alarmed";
}
