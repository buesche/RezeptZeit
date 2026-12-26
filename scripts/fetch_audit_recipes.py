"""Fetch ~30 real recipe pages from marcelpaa.com and ~30 from streusel.ch,
extract snapshots matching src/content/content-script.js, and dump JSON for Node benchmark."""

import json
import os
import re
import urllib.request
from html.parser import HTMLParser

OUT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_audit_snapshots.json")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def fetch(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "de-DE,de;q=0.9"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def extract_sitemap_urls(sitemap_url, include_re, exclude_re=None, limit=30):
    xml = fetch(sitemap_url)
    # Handle sitemap index
    sub_sitemaps = re.findall(r"<loc>\s*(https?://[^<]+sitemap[^<]*\.xml)\s*</loc>", xml, re.I)
    urls = []
    if sub_sitemaps:
        for sm in sub_sitemaps:
            if any(k in sm.lower() for k in ("post", "recipe", "rezept", "wprm")):
                try:
                    sub_xml = fetch(sm)
                    urls.extend(re.findall(r"<loc>\s*(https?://[^<]+)\s*</loc>", sub_xml, re.I))
                except Exception:
                    pass
    else:
        urls = re.findall(r"<loc>\s*(https?://[^<]+)\s*</loc>", xml, re.I)

    # Reverse so we test newer recipes first (which use structured Recipe JSON-LD)
    urls = list(reversed(urls))
    seen = set()
    out = []
    for u in urls:
        u = u.strip()
        if u in seen:
            continue
        if not re.search(include_re, u, re.I):
            continue
        if exclude_re and re.search(exclude_re, u, re.I):
            continue
        seen.add(u)
        out.append(u)
        if len(out) >= limit:
            break
    return out


class SnapshotParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_jsonld = False
        self.jsonld_buf = []
        self.jsonld = []

        self.in_h1 = False
        self.h1_buf = []
        self.h1 = ""

        self.in_title = False
        self.title_buf = []
        self.title = ""

        self.current_tag = None
        self.tag_buf = []
        self.current_heading = ""
        self.sections = []
        self.current_items = []
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        attrs_d = dict(attrs)
        if tag in ("script", "style", "nav", "footer", "aside"):
            if tag == "script" and (attrs_d.get("type") or "").lower() == "application/ld+json":
                self.in_jsonld = True
                self.jsonld_buf = []
            else:
                self.skip_depth += 1
            return
        if self.skip_depth > 0:
            return
        if tag == "h1" and not self.h1:
            self.in_h1 = True
            self.h1_buf = []
        elif tag == "title" and not self.title:
            self.in_title = True
            self.title_buf = []
        elif tag in ("h2", "h3", "h4", "li", "p"):
            self.current_tag = tag
            self.tag_buf = []

    def handle_endtag(self, tag):
        if tag == "script" and self.in_jsonld:
            txt = "".join(self.jsonld_buf).strip()
            if txt:
                self.jsonld.append(txt)
            self.in_jsonld = False
            return
        if tag in ("script", "style", "nav", "footer", "aside") and self.skip_depth > 0:
            self.skip_depth -= 1
            return
        if self.skip_depth > 0:
            return
        if tag == "h1" and self.in_h1:
            self.h1 = re.sub(r"\s+", " ", "".join(self.h1_buf)).strip()
            self.in_h1 = False
        elif tag == "title" and self.in_title:
            self.title = re.sub(r"\s+", " ", "".join(self.title_buf)).strip()
            self.in_title = False
        elif tag == self.current_tag:
            text = re.sub(r"\s+", " ", "".join(self.tag_buf)).strip()
            if tag in ("h2", "h3", "h4") and len(text) >= 3:
                if self.current_items:
                    self.sections.append({"heading": self.current_heading, "items": self.current_items})
                    self.current_items = []
                self.current_heading = text
            elif tag == "li" and len(text) >= 5:
                self.current_items.append(text)
            elif tag == "p" and 18 <= len(text) <= 900:
                self.current_items.append(text)
            self.current_tag = None

    def handle_data(self, data):
        if self.in_jsonld:
            self.jsonld_buf.append(data)
        elif self.skip_depth > 0:
            return
        elif self.in_h1:
            self.h1_buf.append(data)
        elif self.in_title:
            self.title_buf.append(data)
        elif self.current_tag:
            self.tag_buf.append(data)

    def to_snapshot(self, url):
        if self.current_items:
            self.sections.append({"heading": self.current_heading, "items": self.current_items})
        return {
            "url": url,
            "title": self.h1 or self.title,
            "jsonLd": self.jsonld,
            "sections": self.sections,
        }


def fetch_snapshots(site_name, urls, target=50):
    results = []
    for u in urls:
        if len(results) >= target:
            break
        try:
            html = fetch(u)
            p = SnapshotParser()
            p.feed(html)
            snap = p.to_snapshot(u)
            has_recipe_ld = any('"Recipe"' in j or "'Recipe'" in j for j in snap["jsonLd"])
            if has_recipe_ld or (site_name in ("streusel", "brooot") and len(snap["sections"]) >= 2):
                results.append(snap)
        except Exception as e:
            print(f"[{site_name}] SKIP {u}: {e}")
    return results


def main():
    print("Discovering marcelpaa.com recipes...")
    mp_urls = extract_sitemap_urls(
        "https://www.marcelpaa.com/sitemap_index.xml",
        include_re=r"^https://www\.marcelpaa\.com/rezepte/[^/]+/$",
        exclude_re=r"/(page|kategorie|category|tag)/",
        limit=120,
    )
    print(f"Scanning up to {len(mp_urls)} marcelpaa.com URLs")

    print("Discovering streusel.ch recipes...")
    st_urls = extract_sitemap_urls(
        "https://streusel.ch/sitemap_index.xml",
        include_re=r"^https://streusel\.ch/[^/]+/$",
        exclude_re=r"/(ueber|kontakt|impressum|datenschutz|newsletter|buecher|kurse|shop|category|tag|page|rezepte-fuer-uebernachtgare|backblog|haeufige-fragen)/",
        limit=100,
    )
    print(f"Scanning up to {len(st_urls)} streusel.ch URLs")

    print("Discovering brooot.de recipes...")
    br_urls = []
    try:
        br_urls = extract_sitemap_urls(
            "https://www.brooot.de/sitemap_index.xml",
            include_re=r"^https://www\.brooot\.de/[^/]+/[^/]+/$",
            exclude_re=r"/(category|tag|page|lexikon|tipps|anleitungen|shop|kontakt|impressum|datenschutz|ueber)/",
            limit=100,
        )
    except Exception as e:
        print(f"[brooot] sitemap fallback error: {e}")
    print(f"Scanning up to {len(br_urls)} brooot.de URLs")

    data = {
        "marcelpaa": fetch_snapshots("marcelpaa", mp_urls, target=50),
        "streusel": fetch_snapshots("streusel", st_urls, target=50),
        "brooot": fetch_snapshots("brooot", br_urls, target=50),
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    print(
        f"Saved {len(data['marcelpaa'])} marcelpaa + {len(data['streusel'])} streusel + {len(data['brooot'])} brooot snapshots to {OUT_PATH}"
    )


if __name__ == "__main__":
    main()
