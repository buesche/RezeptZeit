/**
 * Content script injected on marcelpaa.com, streusel.ch, brooot.de
 * (and on demand on other recipe sites).
 * - Captures a lightweight, privacy-friendly snapshot of recipe metadata & instructions.
 * - On supported recipe pages, injects a minimal, isolated (Shadow DOM)
 *   "Zeitplan berechnen" button directly below the recipe title / header.
 */

(() => {
  if (window.__rezeptZeitLoaded) return;
  window.__rezeptZeitLoaded = true;

  function captureSnapshot() {
    const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
      .map((el) => el.textContent || "")
      .filter((t) => t.trim().length > 0);

    // Prefer dedicated recipe containers when present (WP Recipe Maker, Tasty, etc.)
    const containers = [
      document.querySelector(".wprm-recipe-instructions-container"),
      document.querySelector(".wprm-recipe-container"),
      document.querySelector(".tasty-recipe-instructions"),
      document.querySelector('[itemtype*="Recipe"]'),
      document.querySelector("article main"),
      document.querySelector("article"),
      document.querySelector("main")
    ].filter(Boolean);

    const root = containers[0] || document.body;
    const sections = [];

    // 1. Check WP Recipe Maker instruction groups explicitly
    const wprmGroups = root.querySelectorAll(".wprm-recipe-instruction-group");
    if (wprmGroups.length > 0) {
      wprmGroups.forEach((group) => {
        const heading = group.querySelector(".wprm-recipe-group-name")?.textContent?.trim() || "";
        const items = Array.from(group.querySelectorAll(".wprm-recipe-instruction-text"))
          .map((el) => el.textContent?.trim() || "")
          .filter((t) => t.length > 5);
        if (items.length > 0) sections.push({ heading, items });
      });
    }

    // 2. Otherwise walk headings & list items/paragraphs inside the article container
    if (sections.length === 0) {
      let current = { heading: "", items: [] };
      const nodes = root.querySelectorAll("h2, h3, h4, ol > li, ul > li, p");
      nodes.forEach((node) => {
        const tag = node.tagName.toLowerCase();
        const text = (node.innerText || node.textContent || "").replace(/\s+/g, " ").trim();
        if (!text || text.length < 4) return;
        if (tag === "h2" || tag === "h3" || tag === "h4") {
          if (current.items.length > 0) sections.push(current);
          current = { heading: text, items: [] };
        } else if (tag === "li" || (tag === "p" && text.length >= 18 && text.length <= 900)) {
          // Avoid duplicating navigation/footer/comment elements
          if (node.closest("nav, footer, header, aside, #comments, .comments, .cookie")) return;
          current.items.push(text);
        }
      });
      if (current.items.length > 0) sections.push(current);
    }

    const h1 = document.querySelector("h1")?.textContent?.trim() || "";
    return {
      url: location.href,
      title: h1 || document.title || "",
      jsonLd,
      sections
    };
  }

  /**
   * Detect whether the current page looks like a single recipe page (not a homepage/category).
   */
  function isLikelyRecipePage() {
    if (document.querySelector(".wprm-recipe-container, .tasty-recipe, [itemtype*='Recipe']")) {
      return true;
    }

    const jsonLdTexts = Array.from(
      document.querySelectorAll('script[type="application/ld+json"]')
    ).map((el) => el.textContent || "");
    if (jsonLdTexts.some((t) => /"@type"\s*:\s*(?:\[[^\]]*)?"Recipe"/i.test(t))) {
      return true;
    }

    // Fallback for blog posts with recipe headings (marcelpaa, streusel, brooot)
    const path = location.pathname;
    if (path === "/" || /\/(kategorie|category|tag|page|suche|shop|kurse|kontakt|impressum|datenschutz)\b/i.test(path)) {
      return false;
    }
    const headings = Array.from(document.querySelectorAll("article h2, article h3, main h2, main h3"))
      .map((el) => el.textContent || "")
      .join(" ");
    return /zubereitung|teigherstellung|stockgare|stückgare|kaltgare|teigreife|vorteig|hauptteig|backen|bulk\s+fermentation|levain|cold\s+proof|instructions|method/i.test(headings);
  }

  /**
   * Inject a clean, minimalist Shadow-DOM button directly below the recipe title / header.
   */
  function injectTimelineButton() {
    if (document.getElementById("rezeptzeit-inline-host")) return;
    if (!isLikelyRecipePage()) return;

    const anchor =
      document.querySelector(".wprm-recipe-name") ||
      document.querySelector(".tasty-recipes-title") ||
      document.querySelector("article h1") ||
      document.querySelector("main h1") ||
      document.querySelector("h1");

    if (!anchor || !anchor.parentNode) return;

    requestAnimationFrame(() => {
      if (document.getElementById("rezeptzeit-inline-host")) return;

      const host = document.createElement("div");
      host.id = "rezeptzeit-inline-host";
      host.style.display = "block";
      host.style.margin = "10px 0 14px";

      const shadow = host.attachShadow({ mode: "open" });

      const style = document.createElement("style");
      style.textContent = `
        :host { all: initial; display: block; }
        .rz-wrap {
          display: inline-flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
        }
        .rz-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 16px;
          border: 1px solid #a8421b;
          border-radius: 8px;
          background: #c24f22;
          color: #ffffff;
          font-family: inherit;
          font-size: 13.5px;
          font-weight: 600;
          line-height: 1.2;
          letter-spacing: -0.01em;
          cursor: pointer;
          box-shadow: 0 2px 10px rgba(194, 79, 34, 0.32), 0 0 0 3px rgba(194, 79, 34, 0.12);
          transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease;
          animation: rz-glow 2.8s ease-in-out infinite;
        }
        .rz-btn:hover {
          background: #ae451c;
          box-shadow: 0 4px 18px rgba(194, 79, 34, 0.46), 0 0 0 4px rgba(194, 79, 34, 0.18);
          transform: translateY(-1px);
        }
        .rz-btn:active {
          transform: translateY(0);
        }
        .rz-btn:focus-visible {
          outline: 2px solid #18181b;
          outline-offset: 2px;
        }
        .rz-icon {
          color: #ffffff;
          flex-shrink: 0;
          display: block;
        }
        @keyframes rz-glow {
          0%, 100% {
            box-shadow: 0 2px 10px rgba(194, 79, 34, 0.30), 0 0 0 2px rgba(194, 79, 34, 0.10);
          }
          50% {
            box-shadow: 0 3px 18px rgba(194, 79, 34, 0.48), 0 0 0 5px rgba(194, 79, 34, 0.16);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .rz-btn {
            animation: none;
          }
        }
        .rz-hint {
          font-size: 12px;
          color: #5f5f66;
          line-height: 1.3;
        }
        .rz-hint[hidden] {
          display: none;
        }
      `;

      const wrap = document.createElement("div");
      wrap.className = "rz-wrap";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rz-btn";
      btn.title = "RezeptZeit-Seitenleiste öffnen und Rückwärts-Zeitplan berechnen";

      const hint = document.createElement("span");
      hint.className = "rz-hint";
      hint.hidden = true;

      const tpl = document.createElement("template");
      tpl.innerHTML = `<svg class="rz-icon" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
      btn.appendChild(tpl.content.firstElementChild);
      btn.appendChild(document.createTextNode("Zeitplan berechnen"));

      const showHint = (text) => {
        hint.textContent = text;
        hint.hidden = false;
      };

      btn.addEventListener("click", () => {
        hint.hidden = true;
        try {
          chrome.runtime.sendMessage({ type: "OPEN_SIDE_PANEL" }, (response) => {
            const lastErr = chrome.runtime.lastError;
            if (lastErr) {
              showHint("Seite bitte kurz neu laden (F5) und erneut versuchen.");
              return;
            }
            if (!response?.ok) {
              showHint("Öffne RezeptZeit oben rechts über das Extension-Symbol.");
            }
          });
        } catch {
          showHint("Seite bitte kurz neu laden (F5) und erneut versuchen.");
        }
      });

      wrap.append(btn, hint);
      shadow.append(style, wrap);
      anchor.insertAdjacentElement("afterend", host);
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "CAPTURE_RECIPE_SNAPSHOT") {
      try {
        const snapshot = captureSnapshot();
        sendResponse({ ok: true, snapshot });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
      return true;
    }
    return false;
  });

  // Inject button on supported recipe sites automatically
  injectTimelineButton();
})();
