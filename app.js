const REPO = "rianhanft/Rians_Evil_Portals_For_Marauder";
const BRANCH = "main";
const API_URL = `https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`;
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/`;

const portalCountNode = document.getElementById("portalCount");
const categoryCountNode = document.getElementById("categoryCount");
const categoryGridNode = document.getElementById("categoryGrid");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const sortOrder = document.getElementById("sortOrder");
const finderStatus = document.getElementById("finderStatus");
const filterButtons = document.querySelectorAll(".filter-btn");
const randomPortalBtn = document.getElementById("randomPortalBtn");

// preview pane
const previewPane = document.getElementById("previewPane");
const previewTitle = document.getElementById("previewTitle");
const previewSub = document.getElementById("previewSub");
const previewFrame = document.getElementById("previewFrame");
const previewEmpty = document.getElementById("previewEmpty");
const previewGithub = document.getElementById("previewGithub");
const previewRaw = document.getElementById("previewRaw");
const previewClose = document.getElementById("previewClose");

let entries = [];
let currentFilter = "all";
let openCategories = new Set();
let activePath = null;
let indexLoaded = false;

const isPortalEntry = (item) =>
  item.type === "blob" &&
  item.path.toLowerCase().endsWith(".html") &&
  item.path.split("/").pop().toLowerCase() !== "index.html";

const formatPortalName = (fileName) =>
  fileName.replace(/\.html$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const getCategoryName = (path) => (path.includes("/") ? path.split("/")[0] : "Root");
const buildPortalUrl = (path) =>
  `https://github.com/${REPO}/blob/${BRANCH}/${path.split("/").map(encodeURIComponent).join("/")}`;
const buildRawUrl = (path) => RAW_BASE + path.split("/").map(encodeURIComponent).join("/");

function getGroups() {
  const query = searchInput.value.trim().toLowerCase();
  const groups = new Map();
  entries.forEach((entry) => {
    const category = getCategoryName(entry.path);
    const name = category.toLowerCase();
    const file = entry.path.split("/").pop().toLowerCase();
    const matchesFilter =
      currentFilter === "all" ||
      (currentFilter === "airport" && /airport|airline/.test(name)) ||
      (currentFilter !== "airport" && name.includes(currentFilter));
    if (
      !matchesFilter ||
      (categoryFilter.value && category !== categoryFilter.value) ||
      (query && !name.includes(query) && !file.includes(query))
    )
      return;
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(entry);
  });
  return [...groups.entries()].sort(([a, aItems], [b, bItems]) => {
    if (sortOrder.value === "count") return bItems.length - aItems.length || a.localeCompare(b);
    return sortOrder.value === "desc" ? b.localeCompare(a) : a.localeCompare(b);
  });
}

function setFilter(filter) {
  currentFilter = filter;
  categoryFilter.value = "";
  render();
}

function makePortalList(items) {
  const list = document.createElement("ul");
  list.className = "portal-list";
  items
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path))
    .forEach((item) => {
      const li = document.createElement("li");
      li.className = "portal-item";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "portal-btn" + (item.path === activePath ? " active" : "");
      btn.dataset.path = item.path;
      const name = document.createElement("span");
      name.className = "pname";
      name.textContent = formatPortalName(item.path.split("/").pop());
      const arrow = document.createElement("span");
      arrow.className = "parrow";
      arrow.textContent = "Preview";
      btn.append(name, arrow);
      btn.addEventListener("click", () => loadPreview(item.path));
      li.append(btn);
      list.append(li);
    });
  return list;
}

function render() {
  filterButtons.forEach((button) => {
    const active = !categoryFilter.value && button.dataset.filter === currentFilter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (!indexLoaded) return;

  const groups = getGroups();
  categoryGridNode.replaceChildren();

  if (!groups.length) {
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "No matching portals found. Try a different search or filter.";
    categoryGridNode.append(message);
    finderStatus.textContent = "";
    return;
  }

  const q = searchInput.value.trim();
  const totalShown = groups.reduce((n, [, items]) => n + items.length, 0);
  finderStatus.textContent = `${totalShown.toLocaleString()} portal${totalShown === 1 ? "" : "s"} across ${groups.length} categor${groups.length === 1 ? "y" : "ies"}${q ? ` matching “${q}”` : ""}.`;

  // auto-open categories when a search narrows things down
  const autoOpen = !!q || groups.length <= 3;

  groups.forEach(([category, items]) => {
    const card = document.createElement("div");
    card.className = "category-card";
    const isOpen = autoOpen || openCategories.has(category);
    if (isOpen) card.classList.add("open");

    const head = document.createElement("button");
    head.type = "button";
    head.className = "category-head";
    head.setAttribute("aria-expanded", String(isOpen));

    const icon = document.createElement("span");
    icon.className = "category-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = category[0].toUpperCase();

    const info = document.createElement("div");
    info.className = "category-info";
    const nm = document.createElement("h3");
    nm.className = "category-name";
    nm.textContent = category;
    const ct = document.createElement("span");
    ct.className = "category-count";
    ct.textContent = `${items.length} ${items.length === 1 ? "portal" : "portals"}`;
    info.append(nm, ct);

    const chev = document.createElement("span");
    chev.className = "chevron";
    chev.setAttribute("aria-hidden", "true");
    chev.textContent = "▶";

    head.append(icon, info, chev);
    head.addEventListener("click", () => {
      const nowOpen = !card.classList.contains("open");
      card.classList.toggle("open", nowOpen);
      head.setAttribute("aria-expanded", String(nowOpen));
      if (nowOpen) openCategories.add(category);
      else openCategories.delete(category);
      if (nowOpen && !card.querySelector(".portal-list")) card.append(makePortalList(items));
    });

    card.append(head);
    if (isOpen) card.append(makePortalList(items));
    categoryGridNode.append(card);
  });
}

function injectBase(html, path) {
  const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
  const baseHref = RAW_BASE + dir.split("/").map(encodeURIComponent).join("/");
  const baseTag = `<base href="${baseHref}">`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + baseTag);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => m + "<head>" + baseTag + "</head>");
  return baseTag + html;
}

async function loadPreview(path) {
  activePath = path;
  document.querySelectorAll(".portal-btn").forEach((b) => b.classList.toggle("active", b.dataset.path === path));

  const fileName = path.split("/").pop();
  previewTitle.textContent = formatPortalName(fileName);
  previewSub.textContent = getCategoryName(path);
  previewGithub.hidden = false;
  previewGithub.href = buildPortalUrl(path);
  previewRaw.hidden = false;
  previewRaw.href = buildRawUrl(path);
  previewEmpty.hidden = true;
  previewPane.classList.add("is-open", "loading");

  try {
    let html;
    if (window.DEMO_PREVIEW && window.DEMO_PREVIEW[path]) {
      html = window.DEMO_PREVIEW[path];
    } else {
      const res = await fetch(buildRawUrl(path));
      if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
      html = await res.text();
    }
    previewFrame.srcdoc = injectBase(html, path);
    previewFrame.hidden = false;
  } catch (err) {
    previewFrame.hidden = true;
    previewEmpty.hidden = false;
    previewEmpty.innerHTML =
      '<span class="big" aria-hidden="true">⚠</span><p>Couldn\'t load this preview. Open it on GitHub instead.</p>';
    console.error(err);
  } finally {
    previewPane.classList.remove("loading");
  }
}

function closePreview() {
  previewPane.classList.remove("is-open");
}

async function loadIndex() {
  indexLoaded = false;
  randomPortalBtn.disabled = true;
  try {
    if (Array.isArray(window.DEMO_ENTRIES)) {
      entries = window.DEMO_ENTRIES.filter(isPortalEntry);
    } else {
      const response = await fetch(API_URL, { headers: { Accept: "application/vnd.github+json" } });
      if (!response.ok) throw new Error(`GitHub API failed: ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.tree) || data.truncated) throw new Error("GitHub returned an incomplete index");
      entries = data.tree.filter(isPortalEntry);
    }
    const categories = [...new Set(entries.map((e) => getCategoryName(e.path)))].sort((a, b) => a.localeCompare(b));
    portalCountNode.textContent = entries.length.toLocaleString();
    categoryCountNode.textContent = categories.length.toLocaleString();
    categoryFilter.replaceChildren(new Option("More filters", ""));
    categories.forEach((c) => categoryFilter.add(new Option(c, c)));
    indexLoaded = true;
    randomPortalBtn.disabled = !entries.length;
    render();
  } catch (error) {
    portalCountNode.textContent = "Unavailable";
    categoryCountNode.textContent = "Unavailable";
    categoryGridNode.replaceChildren();
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "The portal index could not be loaded.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "secondary-btn";
    retry.textContent = "Try again";
    retry.addEventListener("click", loadIndex);
    categoryGridNode.append(message, retry);
    console.error(error);
  }
}

filterButtons.forEach((button) => button.addEventListener("click", () => setFilter(button.dataset.filter)));
categoryFilter.addEventListener("change", () => { currentFilter = "all"; render(); });
sortOrder.addEventListener("change", render);
searchInput.addEventListener("input", render);
document.getElementById("searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  render();
  document.getElementById("archiveHeading").scrollIntoView({ behavior: "smooth", block: "start" });
});
document.getElementById("categoriesLink").addEventListener("click", () => { searchInput.value = ""; setFilter("all"); });
document.getElementById("discoverLink").addEventListener("click", () => { searchInput.value = ""; setFilter("all"); });
randomPortalBtn.addEventListener("click", () => {
  if (!entries.length) return;
  const e = entries[Math.floor(Math.random() * entries.length)];
  loadPreview(e.path);
  if (window.matchMedia("(min-width: 761px)").matches) {
    previewPane.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});
previewClose.addEventListener("click", closePreview);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePreview(); });

loadIndex();
