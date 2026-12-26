/**
 * Built-in example recipe based on Marcel Paa's "Alltags-Baguette" (No-Knead).
 * Allows users to immediately explore the backward timeline without leaving any tab.
 */

export const SAMPLE_RECIPES = [
  {
    id: "marcelpaa-alltags-baguette",
    title: "Alltags-Baguette (No-Knead)",
    author: "Marcel Paa",
    source: "marcelpaa.com",
    url: "https://www.marcelpaa.com/rezepte/alltags-baguette/",
    notes: "Beispielzeitplan mit dehnen & falten und langer kalter oder Raumtemperatur-Gare.",
    steps: [
      {
        id: "mix",
        title: "Zutaten mischen",
        type: "active",
        minDuration: 10,
        maxDuration: 15,
        note: "Mehl, kaltes Wasser, Salz und wenig Hefe von Hand klumpenfrei vermischen (kein Kneten nötig)."
      },
      {
        id: "rest-1",
        title: "Teigruhe (1. Abschnitt)",
        type: "rest",
        minDuration: 30,
        maxDuration: 30,
        note: "Abgedeckt bei Raumtemperatur ruhen lassen."
      },
      {
        id: "fold-1",
        title: "Dehnen & Falten (1/3)",
        type: "active",
        minDuration: 3,
        maxDuration: 5,
        note: "Mit feuchten Händen rundherum dehnen und zur Mitte falten."
      },
      {
        id: "rest-2",
        title: "Teigruhe (2. Abschnitt)",
        type: "rest",
        minDuration: 30,
        maxDuration: 30,
        note: "Abgedeckt bei Raumtemperatur ruhen lassen."
      },
      {
        id: "fold-2",
        title: "Dehnen & Falten (2/3)",
        type: "active",
        minDuration: 3,
        maxDuration: 5,
        note: "Wieder rundherum dehnen und falten, um Spannung aufzubauen."
      },
      {
        id: "rest-3",
        title: "Teigruhe (3. Abschnitt)",
        type: "rest",
        minDuration: 30,
        maxDuration: 30,
        note: "Abgedeckt bei Raumtemperatur ruhen lassen."
      },
      {
        id: "fold-3",
        title: "Dehnen & Falten (3/3)",
        type: "active",
        minDuration: 3,
        maxDuration: 5,
        note: "Letztes Mal dehnen und falten."
      },
      {
        id: "long-ferment",
        title: "Lange Teigführung (Stockgare)",
        type: "rest",
        minDuration: 720,
        maxDuration: 960,
        note: "12–16 Stunden zugedeckt bei Raumtemperatur (oder kalt im Kühlschrank) reifen lassen."
      },
      {
        id: "divide-preshape",
        title: "Teilen & Vorformen",
        type: "active",
        minDuration: 10,
        maxDuration: 10,
        note: "Teig vorsichtig auf bemehlte Arbeitsfläche kippen, teilen und locker vorformen."
      },
      {
        id: "bench-rest",
        title: "Entspannungszeit",
        type: "rest",
        minDuration: 10,
        maxDuration: 15,
        note: "Teiglinge abgedeckt kurz entspannen lassen."
      },
      {
        id: "shape",
        title: "Baguettes formen",
        type: "active",
        minDuration: 10,
        maxDuration: 15,
        note: "Schonend zu Baguettes formen und mit Schluss nach oben ins Bäckerleinen legen."
      },
      {
        id: "final-proof",
        title: "Stückgare (Ofen rechtzeitig vorheizen!)",
        type: "rest",
        minDuration: 40,
        maxDuration: 50,
        note: "Backofen mit Backstein/Blech rechtzeitig auf 250 °C O/U-Hitze vorheizen."
      },
      {
        id: "score-load",
        title: "Einschneiden & Einschießen",
        type: "active",
        minDuration: 5,
        maxDuration: 5,
        note: "Schräg einschneiden, in den Ofen schießen und kräftig bedampfen (Schwaden)."
      },
      {
        id: "bake",
        title: "Backen bei 250 °C",
        type: "bake",
        minDuration: 20,
        maxDuration: 25,
        note: "Goldbraun und knusprig backen."
      }
    ]
  }
];
