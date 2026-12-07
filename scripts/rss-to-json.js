import Parser from "rss-parser";
import fs from "fs";
import OpenAI from "openai";
import {
  changelogChanged,
  changelogKey,
  cleanEntries,
  indexByKey,
  mergeOlderEntries,
  normalizeLink
} from "./changelog-key.js";

//const parser = new Parser();

const parser = new Parser({
  headers: {
    "User-Agent": "Mozilla/5.0 (Sitecore Changelog Reels)"
  }
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const RSS_URL = "https://doc.sitecore.com/changelog/rss.xml";
const OUTPUT = "docs/changelog.json";
const META = "docs/meta.json";

// Load existing changelog (if any)
/*let existing = [];
if (fs.existsSync(OUTPUT)) {
  existing = JSON.parse(fs.readFileSync(OUTPUT));
}*/


let existing = [];
// Exact file text before this run, to tell whether the data changed
let previousText = "";

if (fs.existsSync(OUTPUT)) {
  try {
    previousText = fs.readFileSync(OUTPUT, "utf-8");
    const raw = previousText.trim();
    if (raw) {
      existing = JSON.parse(raw);
    }
  } catch (e) {
    console.warn("⚠️ Failed to parse existing changelog.json, recreating it");
    existing = [];
  }
}

// Normalize stored links and drop malformed or duplicate entries
existing = cleanEntries(existing);


// Index existing items by changelog path, whatever the host
const existingMap = indexByKey(existing);

//const feed = await parser.parseURL(RSS_URL);

let feed;

try {
  feed = await parser.parseURL(RSS_URL);
} catch (err) {
  console.error("❌ Failed to fetch RSS:", err.message);
  process.exit(1); // fail fast so notification triggers
}


const results = [];
const resultKeys = new Set();
let aiCalls = 0;

for (const item of feed.items.slice(0, 30)) {
  const link = normalizeLink(item.link);
  if (link === null) {
    console.warn(
      `⚠️ Skipping "${item.title}": unresolvable link ${JSON.stringify(item.link)}`
    );
    continue;
  }

  // Same item already added this run → keep only one
  const key = changelogKey(link);
  if (resultKeys.has(key)) continue;
  resultKeys.add(key);

  // Already summarized → reuse
  const reused = existingMap.get(key);
  if (reused) {
    results.push(reused);
    continue;
  }

  // New item → AI summary
  aiCalls++;

  const prompt = `
Summarize this Sitecore changelog update in 2 short lines:
1. Summary
2. Why it matters

Title: ${item.title}
Description: ${item.contentSnippet}
`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }]
  });

  const lines = completion.choices[0].message.content
    .split("\n")
    .filter(Boolean);

  results.push({
    date: item.pubDate,
    product: item.categories?.[0] || "SitecoreAI",
    title: item.title,
    link: link,
    enclosure: item.enclosure?.url || null,
    summary: lines[0],
    impact: lines[1]
  });
}

// Merge with old entries that are no longer in the RSS feed
results.push(...mergeOlderEntries(results, existing));

// Sort newest first
results.sort((a, b) => new Date(b.date) - new Date(a.date));

const nextText = JSON.stringify(results, null, 2);

if (changelogChanged(previousText, nextText)) {
  // Save changelog
  fs.writeFileSync(OUTPUT, nextText);

  // Save meta info
  fs.writeFileSync(
    META,
    JSON.stringify(
      {
        lastUpdated: new Date().toISOString(),
        aiCalls
      },
      null,
      2
    )
  );
} else {
  console.log("Changelog unchanged, meta.json left as is");
}

console.log(`AI calls this run: ${aiCalls}`);
