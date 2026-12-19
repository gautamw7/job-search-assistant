const LINKEDIN_RE =
  /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^/?#\s]+)\/?(?:[?#].*)?$/i;
const LINKEDIN_FIND_RE =
  /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[^/?#\s,;'"<>)]+/gi;

/** Canonical key used everywhere (matches the backend's normalize_url). */
export function canonicalLinkedin(url: string): string | null {
  const m = url.trim().match(LINKEDIN_RE);
  return m ? `https://www.linkedin.com/in/${m[1]}` : null;
}

export function extractLinkedinUrls(text: string): string[] {
  const found = text.match(LINKEDIN_FIND_RE) ?? [];
  return found.map((u) => canonicalLinkedin(u)).filter((u): u is string => !!u);
}

export function profileHandle(url: string): string {
  const m = url.match(/\/in\/([^/?#]+)/);
  if (!m) return "LinkedIn profile";
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

export function initials(name: string): string {
  const parts = name.replace(/[-_]/g, " ").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Backend timestamps are local "YYYY-MM-DD HH:mm:ss". */
export function parseWhen(ts: string | null | undefined): Date | null {
  if (!ts) return null;
  const d = new Date(ts.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function timeAgo(ts: string | null | undefined): string {
  const d = parseWhen(ts);
  if (!d) return ts ?? "";
  const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}
