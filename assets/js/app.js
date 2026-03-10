const STORAGE_KEY = "gigacode-theme";
const SYSTEM = "system";
const MOBILE_BREAKPOINT = 1024;

const state = {
  basePath: getBasePath(),
  currentSlug: getSlugFromPath(),
  articles: [],
  themeMode: SYSTEM,
  tocObserver: null,
};

const els = {
  articlesList: document.getElementById("articles-list"),
  tocList: document.getElementById("toc-list"),
  articleContent: document.getElementById("article-content"),
  themeSelect: document.getElementById("theme-select"),
  leftBtn: document.getElementById("open-left"),
  rightBtn: document.getElementById("open-right"),
  overlay: document.getElementById("overlay"),
  closeBtns: document.querySelectorAll("[data-close]"),
};

init().catch((error) => {
  console.error(error);
  els.articleContent.innerHTML = "<h1>Ошибка загрузки</h1><p>Не удалось загрузить контент. Проверьте структуру файлов.</p>";
});

async function init() {
  initTheme();
  initMobilePanels();

  state.articles = await loadArticlesIndex();
  renderArticlesMenu(state.articles);

  if (!state.currentSlug && state.articles.length > 0) {
    redirectToSlug(state.articles[0].slug);
    return;
  }

  const article = state.articles.find((item) => item.slug === state.currentSlug);
  if (!article) {
    els.articleContent.innerHTML = "<h1>Статья не найдена</h1><p>Проверьте URL или список статей слева.</p>";
    renderToc([]);
    return;
  }

  setActiveArticle(article.slug);
  await renderArticle(article);
}

function getBasePath() {
  const marker = "/guide/";
  const idx = window.location.pathname.indexOf(marker);
  return idx >= 0 ? window.location.pathname.slice(0, idx + 1) : "/";
}

function getSlugFromPath() {
  const match = window.location.pathname.match(/\/guide\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : "";
}

function absolutePath(path) {
  return state.basePath + String(path).replace(/^\/+/, "");
}

function redirectToSlug(slug) {
  window.location.replace(absolutePath(`guide/${slug}/`));
}

async function loadArticlesIndex() {
  const response = await fetch(absolutePath("content/articles-index.json"));
  if (!response.ok) {
    throw new Error("Не удалось загрузить articles-index.json");
  }

  const data = await response.json();
  return data
    .filter((item) => item && item.slug && item.path)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function renderArticlesMenu(articles) {
  const html = articles
    .map((item) => {
      const href = absolutePath(`guide/${item.slug}/`);
      return `<li><a href="${href}" data-slug="${escapeHtml(item.slug)}">${escapeHtml(item.title || item.slug)}</a></li>`;
    })
    .join("\n");

  els.articlesList.innerHTML = html;
}

function setActiveArticle(slug) {
  const links = els.articlesList.querySelectorAll("a[data-slug]");
  for (const link of links) {
    if (link.dataset.slug === slug) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

async function renderArticle(article) {
  const response = await fetch(absolutePath(article.path));
  if (!response.ok) {
    throw new Error(`Не удалось загрузить статью: ${article.path}`);
  }

  const raw = await response.text();
  const parsed = parseFrontmatter(raw);
  const title = parsed.frontmatter.title || article.title || article.slug;
  const bodyHtml = window.miniMarked.parse(parsed.content);

  els.articleContent.innerHTML = `<h1>${escapeHtml(title)}</h1>${bodyHtml}`;
  assignHeadingIds();

  const tocItems = buildTocItems();
  renderToc(tocItems);
  activateTocOnScroll();
}

function parseFrontmatter(markdown) {
  const source = String(markdown || "").replace(/\r\n?/g, "\n");
  if (!source.startsWith("---\n")) {
    return { frontmatter: {}, content: source };
  }

  const end = source.indexOf("\n---\n", 4);
  if (end === -1) {
    return { frontmatter: {}, content: source };
  }

  const block = source.slice(4, end);
  const content = source.slice(end + 5);
  const frontmatter = {};

  for (const line of block.split("\n")) {
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) continue;
    frontmatter[m[1]] = m[2].replace(/^"|"$/g, "").trim();
  }

  return { frontmatter, content };
}

function assignHeadingIds() {
  const headings = els.articleContent.querySelectorAll("h2, h3");
  const seen = new Set();

  for (const heading of headings) {
    const baseId = slugify(heading.textContent || "section");
    let id = baseId || "section";
    let counter = 2;

    while (seen.has(id) || document.getElementById(id)) {
      id = `${baseId}-${counter}`;
      counter += 1;
    }

    seen.add(id);
    heading.id = id;
  }
}

function buildTocItems() {
  const headings = els.articleContent.querySelectorAll("h2, h3");
  return Array.from(headings).map((el) => ({
    id: el.id,
    text: el.textContent || "",
    level: Number(el.tagName.replace("H", "")),
  }));
}

function renderToc(items) {
  if (!items.length) {
    els.tocList.innerHTML = "<li><span>Нет разделов H2-H3</span></li>";
    return;
  }

  els.tocList.innerHTML = items
    .map((item) => {
      return `<li data-level="${item.level}"><a href="#${escapeHtml(item.id)}" data-toc-target="${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`;
    })
    .join("\n");
}

function activateTocOnScroll() {
  if (state.tocObserver) {
    state.tocObserver.disconnect();
  }

  const links = new Map();
  for (const a of els.tocList.querySelectorAll("a[data-toc-target]")) {
    links.set(a.dataset.tocTarget, a);
  }

  state.tocObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const link = links.get(entry.target.id);
        if (!link) continue;
        if (entry.isIntersecting) {
          els.tocList.querySelectorAll("a.active").forEach((a) => a.classList.remove("active"));
          link.classList.add("active");
        }
      }
    },
    { rootMargin: "-20% 0px -70% 0px", threshold: 0.01 }
  );

  for (const id of links.keys()) {
    const heading = document.getElementById(id);
    if (heading) {
      state.tocObserver.observe(heading);
    }
  }
}

function initTheme() {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const saved = window.localStorage.getItem(STORAGE_KEY);
  state.themeMode = saved || SYSTEM;

  applyTheme(state.themeMode, media);
  els.themeSelect.value = state.themeMode;

  els.themeSelect.addEventListener("change", () => {
    state.themeMode = els.themeSelect.value;
    window.localStorage.setItem(STORAGE_KEY, state.themeMode);
    applyTheme(state.themeMode, media);
  });

  media.addEventListener("change", () => {
    if (state.themeMode === SYSTEM) {
      applyTheme(SYSTEM, media);
    }
  });
}

function applyTheme(mode, media) {
  const root = document.documentElement;
  if (mode === "light") {
    root.setAttribute("data-theme", "light");
    return;
  }
  if (mode === "dark") {
    root.setAttribute("data-theme", "dark");
    return;
  }

  if (media.matches) {
    root.setAttribute("data-theme", "dark");
  } else {
    root.setAttribute("data-theme", "light");
  }
}

function initMobilePanels() {
  els.leftBtn.addEventListener("click", () => togglePanel("left"));
  els.rightBtn.addEventListener("click", () => togglePanel("right"));

  for (const btn of els.closeBtns) {
    btn.addEventListener("click", () => closePanels());
  }

  els.overlay.addEventListener("click", () => closePanels());

  window.addEventListener("resize", () => {
    if (window.innerWidth >= MOBILE_BREAKPOINT) {
      closePanels();
    }
  });
}

function togglePanel(side) {
  if (window.innerWidth >= MOBILE_BREAKPOINT) return;

  const openClass = side === "left" ? "panel-open-left" : "panel-open-right";
  const otherClass = side === "left" ? "panel-open-right" : "panel-open-left";

  const isOpen = document.body.classList.contains(openClass);
  document.body.classList.remove(otherClass);
  if (isOpen) {
    document.body.classList.remove(openClass);
  } else {
    document.body.classList.add(openClass);
  }

  updatePanelState();
}

function closePanels() {
  document.body.classList.remove("panel-open-left", "panel-open-right");
  updatePanelState();
}

function updatePanelState() {
  const leftOpen = document.body.classList.contains("panel-open-left");
  const rightOpen = document.body.classList.contains("panel-open-right");
  els.leftBtn.setAttribute("aria-expanded", leftOpen ? "true" : "false");
  els.rightBtn.setAttribute("aria-expanded", rightOpen ? "true" : "false");
  els.overlay.hidden = !(leftOpen || rightOpen);
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
