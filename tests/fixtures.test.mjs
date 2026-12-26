import test from "node:test";
import assert from "node:assert/strict";

import { parseRecipeSnapshot } from "../src/parsers/index.js";
import { calculateTimeline } from "../src/core/timeline-engine.js";

test("fixture: marcelpaa.com JSON-LD Alltags-Baguette keeps active time realistic", () => {
  const snapshot = {
    url: "https://www.marcelpaa.com/rezepte/alltags-baguette/",
    title: "Alltags-Baguette",
    jsonLd: [
      JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Recipe",
        name: "Alltags-Baguette",
        recipeInstructions: [
          {
            "@type": "HowToSection",
            name: "Teig zubereiten",
            itemListElement: [
              { "@type": "HowToStep", text: "Wasser und alle weiteren Zutaten in eine Schüssel geben und kurz von Hand vermischen." },
              { "@type": "HowToStep", text: "Den Teig 3-mal im Abstand von 30 Minuten dehnen und falten." },
              { "@type": "HowToStep", text: "Den Teig zugedeckt 12-16 Stunden bei Raumtemperatur reifen lassen." },
              { "@type": "HowToStep", text: "Teig vorsichtig auf die Arbeitsfläche kippen, teilen und vorformen." },
              { "@type": "HowToStep", text: "10 Minuten entspannen lassen, dann zu Baguettes formen." },
              { "@type": "HowToStep", text: "Abgedeckt 40-50 Minuten zur Stückgare ruhen lassen." },
              { "@type": "HowToStep", text: "Backofen rechtzeitig auf 250 °C vorheizen, einschneiden und 20-25 Minuten backen." }
            ]
          }
        ]
      })
    ],
    sections: []
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  const tl = calculateTimeline(parsed.steps, {
    mode: "backward",
    rangeMode: "mid",
    anchorTime: new Date("2026-12-27T09:00:00"),
    now: new Date("2026-12-25T10:00:00")
  });

  // Must NEVER regress to 17h active!
  assert.ok(tl.activeMinutes <= 90, `Expected activeMinutes <= 90, got ${tl.activeMinutes}`);
  assert.ok(tl.passiveMinutes >= 780, `Expected passiveMinutes >= 780, got ${tl.passiveMinutes}`);
  assert.equal(tl.hasFlexibleRange, true);
});

test("fixture: streusel.ch Swiss Zopf / Bürli splits compound room + fridge rest cleanly", () => {
  const snapshot = {
    url: "https://streusel.ch/st-galler-buerli/",
    title: "St.-Galler-Bürli - Streusel",
    jsonLd: [
      JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Recipe",
        name: "St.-Galler-Bürli",
        recipeInstructions: [
          { "@type": "HowToStep", text: "Alle Zutaten kurz verkneten, 1 Stunde bei Raumtemperatur und anschliessend ca. 10–12 Stunden im Kühlschrank ruhen lassen." },
          { "@type": "HowToStep", text: "Teig abstechen, formen und 45 Minuten aufgehen lassen." },
          { "@type": "HowToStep", text: "Bei 230 °C ca. 20 Minuten backen." }
        ]
      })
    ],
    sections: []
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  const tl = calculateTimeline(parsed.steps, {
    mode: "backward",
    rangeMode: "mid",
    anchorTime: new Date("2026-12-27T09:00:00"),
    now: new Date("2026-12-25T10:00:00")
  });

  assert.ok(tl.steps.some((s) => s.type === "fridge" && s.minDuration === 600 && s.maxDuration === 720));
  assert.ok(tl.activeMinutes <= 60, `Expected activeMinutes <= 60, got ${tl.activeMinutes}`);
  assert.ok(tl.passiveMinutes >= 660, `Expected passiveMinutes >= 660, got ${tl.passiveMinutes}`);
});

test("fixture: brooot.de sourdough loaf tracks 12-24h fridge and keeps active low", () => {
  const snapshot = {
    url: "https://www.brooot.de/weizenbrote/bauernbrot/",
    title: "Bauernbrot - brooot.de",
    jsonLd: [],
    sections: [
      { heading: "Sauerteig", items: ["Anstellgut mit Mehl und Wasser verrühren und 12 Stunden reifen lassen."] },
      { heading: "Stockgare", items: ["Teig 2- bis 3-mal alle 30 Minuten dehnen und falten."] },
      { heading: "Kühlschrank", items: ["Im Gärkorb 12–24 Stunden im Kühlschrank ruhen lassen."] },
      { heading: "Backen", items: ["Im gusseisernen Topf 45–50 Minuten backen."] }
    ]
  };

  const parsed = parseRecipeSnapshot(snapshot);
  assert.ok(parsed);
  const tl = calculateTimeline(parsed.steps, {
    mode: "backward",
    rangeMode: "mid",
    anchorTime: new Date("2026-12-28T09:00:00"),
    now: new Date("2026-12-25T10:00:00")
  });

  assert.ok(tl.activeMinutes <= 90, `Expected activeMinutes <= 90, got ${tl.activeMinutes}`);
  assert.ok(tl.passiveMinutes >= 1440, `Expected passiveMinutes >= 1440, got ${tl.passiveMinutes}`);
  assert.ok(tl.maxStartTime.getTime() < tl.minStartTime.getTime());
});
