import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyStepType,
  expandFoldPattern,
  extractDurations,
  extractPrimaryDuration,
  formatDuration,
  formatDurationRange,
  parseIsoDuration
} from "../src/core/duration-parser.js";
import { calculateTimeline, getNextSunday } from "../src/core/timeline-engine.js";
import { formatTimelineText, generateIcs } from "../src/core/ics-exporter.js";
import { SAMPLE_RECIPES } from "../src/core/sample-recipes.js";
import { parseRecipeSnapshot } from "../src/parsers/index.js";

test("parseIsoDuration handles hours, minutes, and days", () => {
  assert.equal(parseIsoDuration("PT45M"), 45);
  assert.equal(parseIsoDuration("PT1H30M"), 90);
  assert.equal(parseIsoDuration("P1DT2H"), 1560);
  assert.equal(parseIsoDuration("invalid"), null);
});

test("extractDurations parses German ranges, decimals, and combined times", () => {
  const r1 = extractDurations("12–16 Stunden bei Raumtemperatur ruhen lassen");
  assert.equal(r1.length, 1);
  assert.equal(r1[0].min, 720);
  assert.equal(r1[0].max, 960);

  const r2 = extractDurations("1,5 bis 2 Std. aufgehen lassen");
  assert.equal(r2[0].min, 90);
  assert.equal(r2[0].max, 120);

  const r3 = extractDurations("Gesamt 1 Std. 30 Min.");
  assert.equal(r3[0].min, 90);
  assert.equal(r3[0].max, 90);

  const r4 = extractPrimaryDuration("Teig über Nacht in den Kühlschrank stellen");
  assert.equal(r4.min, 600);
  assert.equal(r4.max, 720);

  const r5 = extractDurations("Nach 0:45 bis 1 Stunde aus dem Kühlschrank holen");
  assert.equal(r5[0].min, 45);
  assert.equal(r5[0].max, 60);

  const r6 = extractDurations("Dort reift der Teig für 1:15 bis 1:45 Stunden.");
  assert.equal(r6[0].min, 75);
  assert.equal(r6[0].max, 105);

  const r7 = extractDurations("ca. 5 bis 5:30 Stunden Reife");
  assert.equal(r7[0].min, 300);
  assert.equal(r7[0].max, 330);
});

test("expandFoldPattern splits 3x stretch and fold into rest + active steps", () => {
  const steps = expandFoldPattern(
    "Den Teig 3-mal im Abstand von 30 Minuten dehnen und falten."
  );
  assert.ok(Array.isArray(steps));
  assert.equal(steps.length, 6);
  assert.equal(steps[0].type, "rest");
  assert.equal(steps[0].minDuration, 30);
  assert.equal(steps[1].type, "active");
  assert.match(steps[1].title, /1\/3/);
});

test("classifyStepType differentiates active, rest, fridge, and bake", () => {
  assert.equal(classifyStepType("Zutaten von Hand klumpenfrei vermischen"), "active");
  assert.equal(classifyStepType("40 Minuten bei Raumtemperatur ruhen lassen"), "rest");
  assert.equal(classifyStepType("12-24h in den Kühlschrank stellen"), "fridge");
  assert.equal(classifyStepType("Bei 250 Grad 20 Minuten backen"), "bake");
  // Regression: mixed verbs + long duration must be passive rest, never 16h active work
  assert.equal(
    classifyStepType("Teig mischen und 12–16 Stunden abgedeckt bei Raumtemperatur reifen lassen"),
    "rest"
  );
  assert.equal(
    classifyStepType("Teig falten und 2 Stunden ruhen lassen"),
    "rest"
  );
  // Regression from 150-recipe live audit: "bis zum Backen" & "morgens backen" must NOT override fridge/rest
  assert.equal(
    classifyStepType("So kommt der Gärkorb über Nacht bis zum Backen in den Kühlschrank für 12-18 Std."),
    "fridge"
  );
  assert.equal(
    classifyStepType("Den Teig etwa 12-14 Std. bei Raumtemperatur fermentieren lassen. Ideal morgens backen."),
    "rest"
  );
});

test("calculateTimeline works backward and flags late / tight / ok", () => {
  const sample = SAMPLE_RECIPES[0];
  const now = new Date("2026-12-25T10:00:00");
  const target = new Date("2026-12-27T09:00:00");

  const ok = calculateTimeline(sample.steps, {
    mode: "backward",
    rangeMode: "mid",
    anchorTime: target,
    now
  });
  assert.equal(ok.status, "ok");
  assert.equal(ok.endTime.getTime(), target.getTime());
  assert.ok(ok.startTime.getTime() > now.getTime());
  assert.ok(ok.activeMinutes > 0 && ok.passiveMinutes > ok.activeMinutes);
  assert.equal(ok.hasFlexibleRange, true);
  assert.ok(ok.maxStartTime.getTime() < ok.minStartTime.getTime());

  // Per-step choice overrides global rangeMode for just that step
  const withChoice = sample.steps.map((s) =>
    s.id === "long-ferment" ? { ...s, choice: "max" } : s
  );
  const custom = calculateTimeline(withChoice, {
    mode: "backward",
    rangeMode: "min",
    anchorTime: target,
    now
  });
  const fermentStep = custom.steps.find((s) => s.id === "long-ferment");
  assert.equal(fermentStep.duration, 960);

  const lateNow = new Date("2026-12-27T08:00:00");
  const late = calculateTimeline(sample.steps, {
    mode: "backward",
    rangeMode: "max",
    anchorTime: target,
    now: lateNow
  });
  assert.equal(late.status, "late");
  assert.ok(late.leadMinutes < 0);
});

test("parseRecipeSnapshot parses marcelpaa.com DOM snapshot with fold pattern", () => {
  const snapshot = {
    url: "https://www.marcelpaa.com/rezepte/alltags-baguette/",
    title: "Alltags-Baguette – Marcel Paa",
    jsonLd: [],
    sections: [
      {
        heading: "Teigherstellung",
        items: [
          "Alle Zutaten von Hand klumpenfrei vermischen. Den Teig 3-mal im Abstand von 30 Minuten dehnen und falten.",
          "Den Teig zugedeckt 12-16 Stunden bei Raumtemperatur fermentieren lassen."
        ]
      },
      {
        heading: "Formen & Backen",
        items: [
          "Teiglinge vorsichtig teilen und zu Baguettes formen (15 Min.).",
          "Abgedeckt 40-50 Minuten zur Stückgare ruhen lassen.",
          "Bei 250 Grad 20-25 Minuten backen."
        ]
      }
    ]
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  assert.equal(parsed.source, "marcelpaa.com");
  assert.ok(parsed.steps.length >= 8);
  assert.ok(parsed.steps.some((s) => s.type === "bake" && s.minDuration === 20));
  assert.ok(parsed.steps.some((s) => s.maxDuration === 960));
});

test("parseRecipeSnapshot parses generic schema.org JSON-LD recipe", () => {
  const snapshot = {
    url: "https://example-foodblog.de/sauerteigbrot",
    title: "Sauerteigbrot",
    jsonLd: [
      JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Recipe",
            name: "Einfaches Sauerteigbrot",
            recipeInstructions: [
              { "@type": "HowToStep", text: "Zutaten mischen und 10 Minuten kneten." },
              { "@type": "HowToStep", text: "Über Nacht in den Kühlschrank stellen." },
              { "@type": "HowToStep", text: "Bei 240 Grad 45 Minuten backen." }
            ]
          }
        ]
      })
    ],
    sections: []
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  assert.equal(parsed.title, "Einfaches Sauerteigbrot");
  assert.equal(parsed.parser, "JSON-LD");
  assert.equal(parsed.steps.length, 3);
  assert.equal(parsed.steps[1].type, "fridge");
  assert.equal(parsed.steps[2].type, "bake");
});

test("parseRecipeSnapshot parses streusel.ch and splits compound room-temp + fridge phases", () => {
  const snapshot = {
    url: "https://streusel.ch/st-galler-buerli/",
    title: "St.-Galler-Bürli – Streusel",
    jsonLd: [],
    sections: [
      {
        heading: "Vorteig",
        items: [
          "Alle Zutaten kurz verkneten, 1 Stunde bei Raumtemperatur und anschliessend ca. 10–12 Stunden im Kühlschrank ruhen lassen."
        ]
      },
      {
        heading: "Backen",
        items: ["Die Bürli bei 230 Grad ca. 20 Minuten backen."]
      }
    ]
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  assert.equal(parsed.source, "streusel.ch");
  assert.equal(parsed.title, "St.-Galler-Bürli");
  assert.ok(parsed.steps.some((s) => s.type === "rest" && s.minDuration === 60));
  assert.ok(parsed.steps.some((s) => s.type === "fridge" && s.minDuration === 600 && s.maxDuration === 720));
  assert.ok(parsed.steps.some((s) => s.type === "bake" && s.minDuration === 20));
});

test("parseRecipeSnapshot parses brooot.de sourdough recipe with 12-24h fridge and fold range", () => {
  const snapshot = {
    url: "https://www.brooot.de/weizenbrote/beispiel-sauerteigbrot/",
    title: "Rustikales Sauerteigbrot – brooot.de",
    jsonLd: [],
    sections: [
      {
        heading: "Sauerteig",
        items: ["Anstellgut mit Mehl und Wasser verrühren und 12-16 Stunden reifen lassen."]
      },
      {
        heading: "Stockgare",
        items: ["Teig 2- bis 3-mal alle 30 Minuten dehnen und falten."]
      },
      {
        heading: "Stückgare im Kühlschrank",
        items: ["Den geformten Teigling 12–24 Stunden im Kühlschrank reifen lassen."]
      },
      {
        heading: "Backen",
        items: ["Bei 250 Grad 45-50 Minuten im Topf backen."]
      }
    ]
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  assert.equal(parsed.source, "brooot.de");
  assert.equal(parsed.title, "Rustikales Sauerteigbrot");
  assert.ok(parsed.steps.some((s) => s.type === "rest" && s.minDuration === 720 && s.maxDuration === 960));
  assert.ok(parsed.steps.filter((s) => /Dehnen & Falten/.test(s.title)).length === 3);
  assert.ok(parsed.steps.some((s) => s.type === "fridge" && s.minDuration === 720 && s.maxDuration === 1440));
  assert.ok(parsed.steps.some((s) => s.type === "bake" && s.minDuration === 45 && s.maxDuration === 50));
});

test("formatDuration, formatDurationRange, getNextSunday, ICS and text export", () => {
  assert.equal(formatDuration(90), "1 Std. 30 Min.");
  assert.equal(formatDurationRange(720, 960), "12–16 Std.");

  const sun = getNextSunday(new Date("2026-12-26T10:00:00"), 9); // Saturday -> Sunday
  assert.equal(sun.getDay(), 0);
  assert.equal(sun.getHours(), 9);

  const sample = SAMPLE_RECIPES[0];
  const tl = calculateTimeline(sample.steps, {
    mode: "backward",
    anchorTime: sun,
    now: new Date("2026-12-25T10:00:00")
  });
  const ics = generateIcs(sample, tl, { activeOnly: true });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /BEGIN:VALARM/);

  const txt = formatTimelineText(sample, tl);
  assert.match(txt, /Alltags-Baguette/);
  assert.match(txt, /Start:/);
});
