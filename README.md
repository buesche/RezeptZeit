# RezeptZeit

Eine kostenlose Open-Source **Chrome-Erweiterung** (Manifest V3), die Brot- und Backrezepte von deiner gewünschten **Fertigzeit** (z. B. *Sonntag 09:00*) **rückwärts berechnet** und dir klar und minimalistisch zeigt, **wann du aktiv werden musst** – und ob deine Zeit noch reicht.

Optimiert für **[marcelpaa.com](https://www.marcelpaa.com/)**, **[streusel.ch](https://streusel.ch/)**, **[brooot.de](https://www.brooot.de/)**, **[ploetzblog.de](https://www.ploetzblog.de/)**, **[homebaking.at](https://www.homebaking.at/)** und **[theperfectloaf.com](https://www.theperfectloaf.com/)** sowie erweiterbar auf weitere Rezept-Webseiten (via `schema.org/Recipe` JSON-LD & DOM-Erkennung).

![RezeptZeit neben Alltags-Baguette](store-assets/screenshot-1.png)

## Features

- **Rückwärts- & Vorwärtsplanung:** Gib deine Zielzeit ein (z. B. *So 09:00*) und sieh sofort, wann du beginnen musst – oder starte *Jetzt* und sieh die Endzeit.
- **Direkt auf der Rezeptseite:** Auf `marcelpaa.com`, `streusel.ch` und `brooot.de` erscheint ein dezenter **„Zeitplan berechnen“**-Button direkt unter dem Rezepttitel.
- **Flexible Gärzeiten sichtbar (z. B. 12–24 Std. Kühlschrank):** Zeigt sowohl **Frühestens (Max)** als auch **Spätestens (Min)** direkt als Startfenster an und bietet Umschalt-Buttons direkt in der Zeitleiste.
- **Tag, Nacht & Tageswechsel klar getrennt:** Klare `00:00`-Tageslinien auf der Übersichtsleiste, **Neuer Tag**-Abschnitte in der Zeitleiste und ruhig getönte **Nacht**-Phasen (`22:30–06:30`).
- **Sofort-Check „Habe ich genug Zeit?“:** Statusanzeige (Passt / Knapp / Zu spät) mit Ein-Klick-Option für sofortigen Start oder kürzeste Zeiten.
- **Minimalistisch & nur Hell-Modus:** Keine Ablenkung, klare Typografie (`tabular-nums`), moderne SVG-Icons.
- **Voll editierbar:** Jeder Schritt kann angepasst, verschoben, gelöscht oder ergänzt werden; Lieblingsrezepte lassen sich lokal speichern.
- **Erinnerungen & Export:** Lokale Browser-Erinnerungen (`chrome.alarms`), `.ics`-Kalenderexport und kopierbare Text-Zusammenfassung.
- **100 % lokal & privat:** Kein Server, kein Tracking, keine Werbung. Siehe [PRIVACY.md](PRIVACY.md).

![Flexible 12–24 Std. Kühlschrank-Optionen](store-assets/screenshot-2.png)

## Unterstützte Websites

| Website | Unterstützung | Besonderheiten |
| --- | --- | --- |
| `marcelpaa.com` | Eingebaut | Erkennt u. a. *Dehnen & Falten*-Intervalle und lange Stockgaren |
| `streusel.ch` | Eingebaut | Schweizer Rechtschreibung (`anschliessend`, `einschiessen`), trennt Raumtemperatur + Kühlschrank |
| `brooot.de` | Eingebaut | Sauerteig-/Vorteig-/Autolyse-Phasen, Falten-Bereiche (`2- bis 3-mal`) und `12–24 Std.` kalte Gare |
| `ploetzblog.de` | Eingebaut | Klassische Sauerteig-, Vorteig-, Poolish-, Biga- & Stock-/Stückgare-Struktur |
| `homebaking.at` | Eingebaut | Österreichische Back-Terminologie inkl. `Kochstück`, `Teigreife` & `Kaltgare` |
| `theperfectloaf.com` | Eingebaut | Englische Sauerteig-Rezepte (`Levain`, `Bulk Fermentation`, `Cold Proof`, `Bake`) |
| Andere Rezeptseiten | Auf Anfrage (Opt-in) | Einmalige Freigabe pro Domain, nutzt `schema.org/Recipe` JSON-LD & DOM-Fallback |

## Installation (Entwicklermodus)

Dieses Projekt benötigt **keinen Build-Schritt** (reines HTML/CSS/JS mit ES Modules):

1. Repository klonen oder herunterladen.
2. In Chrome `chrome://extensions` öffnen.
3. Oben rechts **Entwicklermodus** aktivieren.
4. Auf **Entpackte Erweiterung laden** klicken und den Projektordner auswählen.
5. Ein Rezept öffnen (z. B. [Alltags-Baguette](https://www.marcelpaa.com/rezepte/alltags-baguette/)) und auf **„Zeitplan berechnen“** oder das **RezeptZeit**-Symbol klicken.

## Tests & Release-ZIP

Voraussetzungen: Node.js 20+ (Tests) und Python 3 (Build/Assets), keine externen Pakete nötig.

```bash
# Unit-Tests ausführen
node --test tests/core.test.mjs

# Release-ZIP für den Chrome Web Store erstellen
python scripts/build_release_zip.py

# Store-Screenshots & Promo-Tile neu generieren (nutzt lokales Chrome)
python scripts/generate_store_assets.py
```

## Projektstruktur

- `manifest.json` – Manifest V3 (`sidePanel`, `host_permissions` für die 3 integrierten Seiten, `optional_host_permissions` für weitere Domains)
- `service-worker.js` – Öffnet das Side Panel & verwaltet lokale Erinnerungen
- `src/content/content-script.js` – Liest Rezeptdaten lokal aus und fügt den Shadow-DOM-Button **„Zeitplan berechnen“** ein
- `src/core/` – Reine, testbare Logik (`duration-parser.js`, `timeline-engine.js`, `ics-exporter.js`, `sample-recipes.js`)
- `src/parsers/` – Modulare Rezept-Parser (`marcelpaa.js`, `streusel.js`, `brooot.js`, `jsonld.js`, `generic-dom.js`, `index.js`)
- `src/sidepanel/` – Minimalistische Side-Panel-UI inkl. eigener SVG-Icon-Bibliothek

## Neue Rezept-Website hinzufügen

Erstelle eine Datei `src/parsers/<site>.js`, die einen `snapshot` (`{ url, title, jsonLd, sections }`) entgegennimmt, registriere sie in `src/parsers/index.js` und ergänze ggf. die Domain in `manifest.json` und `src/sidepanel/sidepanel.js`.

## Lizenz

MIT – siehe [LICENSE](LICENSE).
