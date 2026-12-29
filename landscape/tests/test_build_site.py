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


def test_every_free_text_field_is_escaped(data):
    raw = '<x">'
    source = data["sources"]["sources"][0]
    source.update(license=raw, redistribute_ok="yes", url=f"https://example.org/{raw}")
    pattern = {**source, "id": "beta", "url": f"https://example.org/{{id}}/{raw}"}
    data["sources"]["sources"].append(pattern)
    data["sources"]["gaps"] = [raw]
    for entry, fields in [
        (source, ["name", "provides", "interface"]),
        (pattern, ["name", "provides", "interface"]),
        (data["catalog"]["usecases"][0], ["name", "jtbd"]),
        (data["skills"]["skills"][0], ["title", "description"]),
    ]:
        entry.update(dict.fromkeys(fields, raw))
    html = page(data)
    assert raw not in html
    assert "&lt;x&quot;&gt;" in html


@pytest.mark.parametrize("bad", ["a b", "a&b", 'a"b', "a#b", "A", ""])
def test_an_id_that_would_break_a_link_fails(data, bad):
    data["sources"]["sources"][0]["id"] = bad
    data["catalog"]["usecases"][0]["sources"] = [bad]
    with pytest.raises(ValueError, match="id must"):
        page(data)


def test_a_service_id_that_would_break_a_link_fails(data):
    data["skills"]["skills"][0]["id"] = "a&b"
    data["live_ids"] = {"a&b"}
    with pytest.raises(ValueError, match="id must"):
        page(data)


def test_a_licence_without_our_reading_fails(data):
    data["sources"]["sources"][0]["license"] = "OGL-3.0"
    with pytest.raises(ValueError, match="alpha"):
        page(data)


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
    [
        ("yes", "Can be stored and shared under its terms"),
        ("conditional", "Extra conditions: read the terms first"),
        ("no", "Cannot be stored and shared"),
    ],
)
def test_a_checked_licence_shows_our_reading(data, value, label):
    data["sources"]["sources"][0].update(license="OGL-3.0", redistribute_ok=value)
    html = page(data)
    assert "OGL-3.0" in html
    assert label in html
    assert "Not yet checked" not in html
    assert "Licence checked for 1 of 1 sources" in html


def row(html, marker):
    """The table row that contains the marker."""
    return next(r for r in re.findall(r"<tr.*?</tr>", html, re.DOTALL) if marker in r)


def test_every_entry_shows_its_own_date_and_the_page_shows_the_range(data):
    html = page(data)
    assert '<time datetime="2026-07-17">17 July 2026</time>' in row(html, 'id="source-alpha"')
    assert '<time datetime="2026-07-19">19 July 2026</time>' in row(html, "Idea One")
    assert '<time datetime="2026-07-22">22 July 2026</time>' in html  # the gaps
    assert "between 17 July 2026 and 19 July 2026" in html


def test_rows_carry_the_values_the_filters_use(data):
    assert 'data-topic="Maps and places" data-licence="no"' in row(page(data), 'id="source-alpha"')
    data["sources"]["sources"][0].update(license="OGL-3.0", redistribute_ok="no")
    assert 'data-licence="yes"' in row(page(data), 'id="source-alpha"')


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
    sample, demo = '<span class="tag">Sample data</span>', '<span class="tag">Demo</span>'
    html = page(data)
    assert sample not in html
    assert demo not in html
    data["skills"]["skills"][0]["sampleData"] = True
    assert sample in page(data)
    data["skills"]["skills"][0]["demoOnly"] = True
    html = page(data)
    assert demo in html
    assert sample not in html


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
    # No inline script, style or event handler, so the strict Content-Security-Policy blocks nothing.
    assert "default-src 'none'" in html
    assert not re.search(r"<style|<script(?! src)|<[^>]+\s(style|on\w+)=", html)
