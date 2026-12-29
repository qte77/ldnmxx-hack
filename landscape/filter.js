// Hides rows that do not match. All rows are in the page itself, so it also works without this script.
const q = document.getElementById("q");
const topic = document.getElementById("topic");
const licensed = document.getElementById("licensed");
const count = document.getElementById("count");
const sources = [...document.querySelectorAll("#source-table tbody tr")];
const ideas = [...document.querySelectorAll("#idea-table tbody tr")];
const text = new Map([...sources, ...ideas].map((row) => [row, row.textContent.toLowerCase()]));

function apply() {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  const found = (row) => words.every((word) => text.get(row).includes(word));
  for (const row of sources) {
    row.hidden = !(
      found(row) &&
      (!topic.value || row.dataset.topic === topic.value) &&
      (!licensed.checked || row.dataset.licence === "yes")
    );
  }
  for (const row of ideas) row.hidden = !found(row);
  const shown = (rows) => rows.filter((row) => !row.hidden).length;
  count.textContent = `Showing ${shown(sources)} of ${sources.length} sources and ${shown(ideas)} of ${ideas.length} ideas.`;
}

// An idea can link to a source that the filters hide: clear them so the link works.
function reveal() {
  const row = document.getElementById(location.hash.slice(1));
  if (!row || !row.hidden) return;
  q.value = "";
  topic.value = "";
  licensed.checked = false;
  apply();
  row.scrollIntoView();
}

for (const control of [q, topic, licensed]) control.addEventListener("input", apply);
window.addEventListener("hashchange", reveal);
// Clicking the same link twice does not change the address, so there is no hashchange.
document.addEventListener("click", (event) => {
  if (event.target.closest?.("a")?.hash === location.hash) reveal();
});
// Some browsers restore the old filter values when you come back to the page.
window.addEventListener("pageshow", apply);
document.getElementById("filters").hidden = false;
apply();
