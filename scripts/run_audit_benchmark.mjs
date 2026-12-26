/**
 * Benchmark our real parsers and timeline engine across ~30 marcelpaa.com
 * and ~30 streusel.ch snapshots fetched by scripts/fetch_audit_recipes.py.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parseRecipeSnapshot } from "../src/parsers/index.js";
import { calculateTimeline } from "../src/core/timeline-engine.js";
import { formatDuration } from "../src/core/duration-parser.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "_audit_snapshots.json");

if (!fs.existsSync(dataPath)) {
  console.error("Missing _audit_snapshots.json. Run scripts/fetch_audit_recipes.py first.");
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
const anchor = new Date("2026-12-27T09:00:00");
const now = new Date("2026-12-25T10:00:00");

function auditSite(siteName, snapshots) {
  let ok = 0;
  let failedParse = 0;
  const issues = [];

  for (const snap of snapshots) {
    const parsed = parseRecipeSnapshot(snap);
    if (!parsed || parsed.steps.length === 0) {
      failedParse++;
      issues.push({ url: snap.url, reason: "NO_STEPS_PARSED" });
      continue;
    }

    const tl = calculateTimeline(parsed.steps, {
      mode: "backward",
      rangeMode: "mid",
      anchorTime: anchor,
      now
    });

    const activeRatio = tl.totalMinutes > 0 ? tl.activeMinutes / tl.totalMinutes : 0;
    const hasBake = tl.steps.some((s) => s.type === "bake");
    const longActive = tl.steps.filter((s) => s.type === "active" && s.duration >= 60);

    const flags = [];
    if (longActive.length > 0) flags.push(`LONG_ACTIVE(${longActive.map((s) => `${s.duration}m`).join(",")})`);
    if (tl.activeMinutes > 180) flags.push(`HIGH_ACTIVE(${formatDuration(tl.activeMinutes)})`);
    if (tl.totalMinutes < 20) flags.push(`TINY_TOTAL(${tl.totalMinutes}m)`);
    if (tl.totalMinutes > 72 * 60) flags.push(`HUGE_TOTAL(${formatDuration(tl.totalMinutes)})`);
    if (activeRatio > 0.85 && tl.totalMinutes >= 120) flags.push(`ACTIVE_RATIO(${Math.round(activeRatio * 100)}%)`);
    if (!hasBake && /brot|baguette|zopf|brötchen|bürli|kranz|kuchen|focaccia|weggen/i.test(parsed.title)) {
      flags.push("NO_BAKE_STEP");
    }

    if (flags.length > 0) {
      issues.push({
        url: snap.url,
        title: parsed.title,
        parser: parsed.parser,
        steps: parsed.steps.length,
        total: formatDuration(tl.totalMinutes),
        active: formatDuration(tl.activeMinutes),
        passive: formatDuration(tl.passiveMinutes),
        flags
      });
    } else {
      ok++;
    }
  }

  console.log(`\n=== ${siteName.toUpperCase()} (${snapshots.length} recipes) ===`);
  console.log(`Clean: ${ok}/${snapshots.length} | Failed parse: ${failedParse} | Flagged: ${issues.length - failedParse}`);
  for (const iss of issues) {
    if (iss.reason) {
      console.log(`  [FAIL] ${iss.url} -> ${iss.reason}`);
    } else {
      console.log(
        `  [FLAG] ${iss.title} (${iss.parser}) | ${iss.steps} steps | total=${iss.total} active=${iss.active} rest=${iss.passive} | ${iss.flags.join(", ")}`
      );
      console.log(`         ${iss.url}`);
    }
  }
}

auditSite("marcelpaa", data.marcelpaa || []);
auditSite("streusel", data.streusel || []);
auditSite("brooot", data.brooot || []);
