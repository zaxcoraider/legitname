export type Platform = "telegram" | "github" | "web" | "x" | "tgbot";
export interface LinkView {
  platform: Platform; label: string; linkedAt: number; fresh: boolean;
  /** Found by a typed Telegram @username (usernames can change hands). */
  byUsername?: boolean;
  labelSeenDays?: number;
}
export interface CheckResult {
  status: "verified" | "not_linked" | "no_such_name" | "bad_query";
  query: string;
  handle?: string;
  links?: LinkView[];
  matched?: LinkView;
  panic?: { since: number; clearAt: number | null } | null;
  idAgeDays?: number | null;
  lookalikeOf?: string | null;
}
export const platformName: Record<Platform, string> = { telegram: "Telegram", github: "GitHub", web: "Website", x: "X", tgbot: "Telegram bot" };
export function linkHref(l: LinkView): string | undefined {
  const v = l.label.replace(/^@/, "");
  switch (l.platform) {
    case "telegram": return l.label.startsWith("@") ? `https://t.me/${v}` : undefined;
    case "github": return `https://github.com/${v}`;
    case "web": return `https://${v}`;
    case "x": return `https://x.com/${v}`;
    case "tgbot": return `https://t.me/${v}`;
  }
}
