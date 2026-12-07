// Cross-host matching of changelog entries. No side effects, so it can be
// imported and checked offline.

const DOC_PREFIX = "https://doc.sitecore.com/changelog/";
const PREFIXES = [
  "https://developers.sitecore.com/changelog/",
  DOC_PREFIX
];
const KEY_PREFIX = "changelog:";

// Clean http(s) URL string, or null when the link can't be resolved.
// Fixes object links, doubled slashes and %0a around path segments only.
export function normalizeLink(link) {
  let value = link;
  if (link !== null && typeof link === "object") {
    value = [link.href, link.url, link.$?.href, link._].find(
      v => typeof v === "string"
    );
  }
  if (typeof value !== "string") return null;
  value = value.trim();
  if (value.includes("[object Object]")) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const pathname = url.pathname
    .replace(/\/{2,}/g, "/")
    .split("/")
    .map(segment => segment.replace(/^(?:%0a)+|(?:%0a)+$/gi, ""))
    .join("/");
  return url.origin + pathname + url.search + url.hash;
}

// Same key for an entry on either host; anything else keys only to itself
export function changelogKey(link) {
  const normalized = normalizeLink(link);
  if (normalized === null) return link;
  for (const prefix of PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return KEY_PREFIX + normalized.slice(prefix.length);
    }
  }
  return normalized;
}

export function isDocLink(link) {
  const normalized = normalizeLink(link);
  return normalized !== null && normalized.startsWith(DOC_PREFIX);
}

// Key → entry; a doc.sitecore.com entry wins, otherwise the first one
export function indexByKey(entries) {
  const map = new Map();
  for (const entry of entries) {
    const key = changelogKey(entry.link);
    const current = map.get(key);
    if (!current || (!isDocLink(current.link) && isDocLink(entry.link))) {
      map.set(key, entry);
    }
  }
  return map;
}

// Existing entries to append after results, in their original order
export function mergeOlderEntries(results, existing) {
  const resultKeys = new Set(results.map(r => changelogKey(r.link)));
  const docKeys = new Set(
    existing.filter(e => isDocLink(e.link)).map(e => changelogKey(e.link))
  );
  return existing.filter(entry => {
    const key = changelogKey(entry.link);
    if (resultKeys.has(key)) return false;
    if (!isDocLink(entry.link) && docKeys.has(key)) return false;
    return true;
  });
}

// Entries with normalized links, one per key (same winner as indexByKey),
// in input order; unresolvable links are dropped
export function cleanEntries(entries) {
  const resolved = entries
    .map(entry => ({ entry, link: normalizeLink(entry.link) }))
    .filter(r => r.link !== null)
    .map(r => ({ ...r.entry, link: r.link }));
  const winners = new Set(indexByKey(resolved).values());
  return resolved.filter(entry => winners.has(entry));
}

// True when the new changelog.json text differs from the previous (null = none)
export function changelogChanged(previousText, nextText) {
  return (previousText ?? "") !== nextText;
}
