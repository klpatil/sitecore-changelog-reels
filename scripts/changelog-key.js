// Cross-host matching of changelog entries. No side effects, so it can be
// imported and checked offline.

const DOC_PREFIX = "https://doc.sitecore.com/changelog/";
const PREFIXES = [
  "https://developers.sitecore.com/changelog/",
  DOC_PREFIX
];
const KEY_PREFIX = "changelog:";

// Same key for an entry on either host; anything else keys only to itself
export function changelogKey(link) {
  if (typeof link !== "string") return link;
  for (const prefix of PREFIXES) {
    if (link.startsWith(prefix)) {
      return KEY_PREFIX + link.slice(prefix.length);
    }
  }
  return link;
}

export function isDocLink(link) {
  return typeof link === "string" && link.startsWith(DOC_PREFIX);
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
