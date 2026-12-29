"""Build the public "Sources and use cases" page for GitHub Pages.

Usage: python3 landscape/build_site.py [output folder, default _site]

Only the fields named here are published: the data files also hold internal notes. Every value is
escaped. Bad data stops the build, so a wrong page is never published.
"""

import json
import re
import shutil
import sys
from datetime import date
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
APP = "https://sortmy.london/"

ACCESS = {
    "keyless": "No key needed",
    "free-key": "Free key",
    "registration": "Registration",
    "paid": "Paid",
    "tou-gated": "Restricted by terms of use",
    "website-only": "Website only, no API",
}
CATEGORY = {
    "transport": "Transport",
    "geo": "Maps and places",
    "gov-civic-env": "Government, civic and environment",
    "business": "Business",
    "data-platform": "Data platforms",
    "community": "Community",
    "work-learning": "Work and learning",
    "weather-energy": "Weather and energy",
    "tenders-grants": "Tenders and grants",
    "culture-leisure": "Culture and leisure",
}
REUSE = {
    "yes": "Can be stored and shared under its terms",
    "conditional": "Extra conditions: read the terms first",
    "no": "Cannot be stored and shared",
}
STATUS = {
    "v1": "Shortlisted",
    "committed": "Shortlisted",
    "backlog": "Idea",
    "round-2": "Idea",
    "round-3": "Idea",
}
# Catalogue id -> workflow id, for services renamed since the catalogue was written.
RENAMED = {"on-it": "sort-my-route"}


def label(labels: dict[str, str], key: str | None, entry_id: str) -> str:
    if key not in labels:
        raise ValueError(f"{entry_id}: unknown value {key!r}, expected one of {sorted(labels)}")
    return labels[key]


def link_id(entry_id: str) -> str:
    """The id, if it can be used in a link as it is."""
    if not re.fullmatch(r"[a-z0-9-]+", entry_id):
        raise ValueError(f"{entry_id!r}: id must be lower-case letters, digits and hyphens")
    return entry_id


def day(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d.day} {d:%B %Y}"


def time_tag(iso: str) -> str:
    return f'<time datetime="{escape(iso)}">{day(iso)}</time>'


def source_name(source: dict) -> str:
    """The source's name, linked unless its address is a pattern with {placeholders}."""
    url = source["url"]
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname:
        raise ValueError(f"{source['id']}: url must be a full https address, got {url!r}")
    name = escape(source["name"])
    if "{" in url:
        return f"<strong>{name}</strong> <code>{escape(url)}</code>"
    return f'<a href="{escape(url)}" rel="noopener noreferrer"><strong>{name}</strong></a>'


def source_row(source: dict) -> str:
    sid = link_id(source["id"])
    topic = label(CATEGORY, source["category"], sid)
    if source.get("license"):
        reuse = label(REUSE, source.get("redistribute_ok"), sid)
        licence = f'{escape(source["license"])}<span class="sub">{reuse}</span>'
    else:
        licence = '<span class="unchecked">Not yet checked</span>'
    checked = "yes" if source.get("license") else "no"
    return (
        f'<tr id="source-{escape(sid)}" data-topic="{escape(topic)}" data-licence="{checked}">'
        f'<td data-label="Source">{source_name(source)}<span class="sub">{escape(source["provides"])}</span></td>'
        f'<td data-label="Topic">{escape(topic)}</td>'
        f'<td data-label="Access">{label(ACCESS, source["access"], sid)}'
        f'<span class="sub">{escape(source["interface"])}</span></td>'
        f'<td data-label="Licence">{licence}</td>'
        f'<td data-label="Last checked">{time_tag(source["last_checked"])}</td></tr>'
    )


def idea_row(idea: dict, names: dict[str, str]) -> str:
    links = []
    for sid in idea["sources"]:
        if sid not in names:
            raise ValueError(f"{idea['id']}: unknown source {sid!r}")
        links.append(f'<a href="#source-{escape(sid)}">{escape(names[sid])}</a>')
    return (
        f'<tr><td data-label="Use case"><strong>{escape(idea["name"])}</strong>'
        f'<span class="sub">{escape(idea["jtbd"])}</span></td>'
        f'<td data-label="Status">{label(STATUS, idea["status"], idea["id"])}</td>'
        f'<td data-label="Possible sources">{", ".join(links)}</td>'
        f'<td data-label="Last checked">{time_tag(idea["last_checked"])}</td></tr>'
    )


def live_item(skill: dict) -> str:
    tag = "Demo" if skill.get("demoOnly") else "Sample data" if skill["sampleData"] else ""
    badge = f' <span class="tag">{tag}</span>' if tag else ""
    return (
        f'<li><a href="{APP}?usecase={link_id(skill["id"])}"><strong>{escape(skill["title"])}</strong></a>{badge}'
        f'<span class="sub">{escape(skill["description"])}</span></li>'
    )


def render(sources: dict, catalog: dict, skills: dict, live_ids: set[str]) -> str:
    entries = sources["sources"]
    names = {}
    for source in entries:
        if source["id"] in names:
            raise ValueError(f"duplicate source id {source['id']!r}")
        names[source["id"]] = source["name"]

    listed = {skill["id"] for skill in skills["skills"]}
    if listed != live_ids:
        raise ValueError(f"agent-skills index and usecases/ disagree on: {sorted(listed ^ live_ids)}")
    ideas = [i for i in catalog["usecases"] if RENAMED.get(i["id"], i["id"]) not in live_ids]

    dates = sorted(entry["last_checked"] for entry in entries + ideas)
    topics = sorted({label(CATEGORY, s["category"], s["id"]) for s in entries})
    return Template((HERE / "template.html").read_text(encoding="utf-8")).substitute(
        app=APP,
        first_date=day(dates[0]),
        last_date=day(dates[-1]),
        licence_count=sum(1 for s in entries if s.get("license")),
        source_count=len(entries),
        idea_count=len(ideas),
        live_count=len(listed),
        topic_options="".join(f"<option>{escape(t)}</option>" for t in topics),
        live_items="\n".join(live_item(s) for s in skills["skills"]),
        source_rows="\n".join(source_row(s) for s in entries),
        idea_rows="\n".join(idea_row(i, names) for i in ideas),
        gap_items="\n".join(f"<li>{escape(g)}</li>" for g in sources["gaps"]),
        gap_date=time_tag(sources["updated"]),
    )


def build(root: Path, out: Path) -> None:
    def load(name: str) -> dict:
        return json.loads((root / name).read_text(encoding="utf-8"))

    html = render(
        sources=load("data/sources.json"),
        catalog=load("data/usecase-catalog.json"),
        skills=load("ui/public/.well-known/agent-skills/index.json"),
        live_ids={p.stem for p in (root / "usecases").glob("*.json")},
    )
    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(html, encoding="utf-8")
    for asset in (HERE / "style.css", HERE / "filter.js", root / "ui/public/favicon.svg"):
        shutil.copyfile(asset, out / asset.name)


if __name__ == "__main__":
    build(HERE.parent, Path(sys.argv[1] if len(sys.argv) > 1 else "_site"))
