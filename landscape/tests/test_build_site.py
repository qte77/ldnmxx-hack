"""Tests for the landscape page generator: honest labels, safe HTML, and data that fails loudly."""

import copy
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "landscape"))

import build_site  # noqa: E402

SOURCE = {
    "id": "alpha",
    "name": "V&A <Alpha>",
    "category": "geo",
    "provides": 'jobs <-> places, "quoted" ©',
    "interface": "rest-json",
    "access": "keyless",
    "url": "https://example.org/api",
    "confidence": "high",
    "notes": "SECRET-NOTE someone@example.org",
    "redistribute_note": "SECRET-REDISTRIBUTE",
    "last_checked": "2026-07-17",
}
IDEA = {
    "id": "idea-one",
    "name": "Idea One",
    "status": "backlog",
    "jtbd": "is it <safe>?",
    "sources": ["alpha"],
    "risk": "SECRET-RISK",
    "last_checked": "2026-07-19",
}
SKILL = {"id": "live-one", "title": "Live One", "description": "Does a thing.", "sampleData": False}


@pytest.fixture
def data():
    return copy.deepcopy(
        {
            "sources": {
                "updated": "2026-07-22",
                "note": "SECRET-TOP",
                "gaps": ["No <open> data."],
                "sources": [SOURCE],
            },
            "catalog": {"cut": ["SECRET-CUT"], "usecases": [IDEA]},
            "skills": {"skills": [SKILL]},
            "live_ids": {"live-one"},
        }
    )


def page(data):
    return build_site.render(**data)


def test_values_from_the_data_are_escaped(data):
    html = page(data)
    assert "V&amp;A &lt;Alpha&gt;" in html
    assert "jobs &lt;-&gt; places, &quot;quoted&quot; ©" in html
    assert "is it &lt;safe&gt;?" in html
    assert "No &lt;open&gt; data." in html


def test_internal_fields_are_never_published(data):
    assert "SECRET" not in page(data)
    assert "someone@example.org" not in page(data)


@pytest.mark.parametrize("url", ["javascript:alert(1)", "http://example.org", "https://", "", "//example.org"])
def test_a_source_without_a_full_https_url_fails(data, url):
    data["sources"]["sources"][0]["url"] = url
    with pytest.raises(ValueError, match="alpha"):
        page(data)


def test_a_url_template_is_shown_but_not_linked(data):
    data["sources"]["sources"][0]["url"] = "https://example.org/{id}/x"
    html = page(data)
    assert "https://example.org/{id}/x" in html
    assert 'href="https://example.org/{id}/x"' not in html


def test_a_missing_licence_says_not_yet_checked(data):
    html = page(data)
    assert "Not yet checked" in html
    assert "Licence checked for 0 of 1 sources" in html


@pytest.mark.parametrize(
    ("value", "label"),
    [("yes", "Can be stored and shared"), ("conditional", "With conditions"), ("no", "Cannot be stored and shared")],
)
def test_a_checked_licence_shows_our_reading(data, value, label):
    data["sources"]["sources"][0].update(license="OGL-3.0", redistribute_ok=value)
    html = page(data)
    assert "OGL-3.0" in html
    assert label in html
    assert "Not yet checked" not in html
    assert "Licence checked for 1 of 1 sources" in html


def test_every_entry_shows_its_own_date_and_the_page_shows_the_range(data):
    html = page(data)
    assert "17 July 2026" in html
    assert "19 July 2026" in html
    assert "between 17 July 2026 and 19 July 2026" in html


@pytest.mark.parametrize(
    ("status", "label"),
    [
        ("v1", "Shortlisted"),
        ("committed", "Shortlisted"),
        ("backlog", "Idea"),
        ("round-2", "Idea"),
        ("round-3", "Idea"),
    ],
)
def test_catalogue_statuses_become_public_words(data, status, label):
    data["catalog"]["usecases"][0]["status"] = status
    html = page(data)
    assert f">{label}<" in html
    assert status not in re.sub(r"<[^>]+>", " ", html)


def test_an_unknown_status_fails(data):
    data["catalog"]["usecases"][0]["status"] = "shipped"  # shipped, but no workflow file
    with pytest.raises(ValueError, match="idea-one"):
        page(data)


def test_live_follows_the_workflow_files_not_the_catalogue(data):
    data["catalog"]["usecases"].append({**IDEA, "id": "live-one", "name": "Old Name", "status": "round-2"})
    html = page(data)
    assert "Old Name" not in html
    assert 'href="https://sortmy.london/?usecase=live-one"' in html


def test_sample_and_demo_services_are_labelled(data):
    data["skills"]["skills"][0]["sampleData"] = True
    assert "Sample data" in page(data)
    data["skills"]["skills"][0]["demoOnly"] = True
    assert "Demo" in page(data)


def test_a_live_list_that_disagrees_with_the_workflow_files_fails(data):
    data["live_ids"] = {"live-one", "live-two"}
    with pytest.raises(ValueError, match="live-two"):
        page(data)


def test_duplicate_source_ids_fail(data):
    data["sources"]["sources"].append(copy.deepcopy(SOURCE))
    with pytest.raises(ValueError, match="alpha"):
        page(data)


def test_an_idea_with_an_unknown_source_fails(data):
    data["catalog"]["usecases"][0]["sources"] = ["missing"]
    with pytest.raises(ValueError, match="missing"):
        page(data)


class Links(HTMLParser):
    """Collects ids, link targets and loaded files."""

    def __init__(self):
        super().__init__()
        self.ids, self.hrefs, self.loaded = [], [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a":
            self.hrefs.append(a["href"])
        elif "src" in a or "href" in a:
            self.loaded.append(a.get("src") or a["href"])


def test_the_real_site_builds_complete_and_self_contained(tmp_path):
    out = tmp_path / "_site"
    build_site.build(ROOT, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    links = Links()
    links.feed(html)

    # Every source is in the HTML itself, so the page can be read without JavaScript.
    sources = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))["sources"]
    assert {f"source-{s['id']}" for s in sources} <= set(links.ids)
    for workflow in (ROOT / "usecases").glob("*.json"):
        assert f"https://sortmy.london/?usecase={workflow.stem}" in links.hrefs

    assert len(links.ids) == len(set(links.ids))
    assert {h[1:] for h in links.hrefs if h.startswith("#")} <= set(links.ids)
    # Relative files only: the site is served under /ldnmxx-hack/, and nothing loads from elsewhere.
    assert links.loaded
    for name in links.loaded:
        assert re.fullmatch(r"[\w-]+\.(css|js|svg)", name)
        assert (out / name).is_file()
    assert not re.search(r"url\(|@import", (out / "style.css").read_text(encoding="utf-8"))
    assert "$" not in html
