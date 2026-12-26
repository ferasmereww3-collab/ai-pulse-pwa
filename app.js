// AI Pulse — Frontend PWA Controller

const COMPANIES = {
  all: { label: "الكل", color: "#38BDF8" },
  openai: { label: "OpenAI", color: "#10A37F" },
  anthropic: { label: "Anthropic", color: "#D97757" },
  google: { label: "Google AI", color: "#4285F4" },
  xai: { label: "xAI · Grok", color: "#A855F7" },
  deepseek: { label: "DeepSeek", color: "#06B6D4" }
};

const PEOPLE = [
  "الكل",
  "Sam Altman",
  "Dario Amodei",
  "Demis Hassabis",
  "Sundar Pichai",
  "Elon Musk",
  "Liang Wenfeng"
];

const CATEGORIES = {
  all: { label: "الكل", icon: "" },
  release: { label: "إطلاق وتطوير", icon: "🚀" },
  controversy: { label: "مشاكل وجدل", icon: "⚠️" },
  statement: { label: "تصريحات", icon: "🎙️" },
  video: { label: "فيديو وتجربة", icon: "🎥" },
  rumor: { label: "توقعات وتسريبات", icon: "🔮" }
};

const state = {
  items: [],
  aiMode: "direct",
  lang: localStorage.getItem("ai_pulse_lang") || "ar",
  theme: localStorage.getItem("ai_pulse_theme") || "dark",
  savedIds: new Set(JSON.parse(localStorage.getItem("ai_pulse_saved") || "[]")),
  filters: {
    company: "all",
    person: "الكل",
    category: "all",
    query: ""
  }
};

// DOM References
const reelsContainer = document.getElementById("reels-container");
const exploreList = document.getElementById("explore-list");
const savedList = document.getElementById("saved-list");
const statusBadge = document.getElementById("status-badge");
const langToggle = document.getElementById("lang-toggle");
const themeToggle = document.getElementById("theme-toggle");
const refreshBtn = document.getElementById("refresh-btn");
const searchInput = document.getElementById("search-input");
const clearSearchBtn = document.getElementById("clear-search");
const resetFiltersBtn = document.getElementById("reset-filters");
const resultsCount = document.getElementById("results-count");
const savedCountDot = document.getElementById("saved-count-dot");
const clearSavedBtn = document.getElementById("clear-saved");
const toastEl = document.getElementById("toast");

// Utility: Relative Arabic Time
function formatTimeAgo(isoDate) {
  const diffSec = Math.max(1, Math.floor((Date.now() - Date.parse(isoDate)) / 1000));
  if (diffSec < 60) return "الآن";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} يوم`;
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2300);
}

function getDisplayText(item) {
  const useArabic = state.lang === "ar" && item.title_ar;
  return {
    title: useArabic ? item.title_ar : item.title_en,
    summary: useArabic ? (item.summary_ar || item.summary_en) : item.summary_en,
    isLtr: !useArabic
  };
}

// Fetch News from Serverless API
async function loadNews(forceRefresh = false) {
  refreshBtn.classList.add("spinning");
  statusBadge.textContent = "جاري جلب الأخبار...";

  try {
    const res = await fetch(`/api/news${forceRefresh ? "?refresh=1" : ""}`);
    if (!res.ok) throw new Error("Network error");
    const data = await res.json();

    state.items = Array.isArray(data.items) ? data.items : [];
    state.aiMode = data.aiMode || "direct";

    const modeLabel = state.aiMode === "gemini" ? "ملخص بالذكاء الاصطناعي ✨" : "مصادر مباشرة";
    statusBadge.textContent = `${modeLabel} · ${formatTimeAgo(data.updatedAt)}`;

    renderReels();
    renderExplore();
    renderSaved();
    if (forceRefresh) showToast("تم تحديث الأخبار بنجاح");
  } catch (err) {
    statusBadge.textContent = "تعذر الاتصال";
    reelsContainer.innerHTML = `
      <div class="empty-state">
        <p>تعذر تحميل الأخبار حالياً. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.</p>
        <button class="chip active" onclick="loadNews(true)">إعادة المحاولة</button>
      </div>`;
  } finally {
    refreshBtn.classList.remove("spinning");
  }
}

// Render Reels Feed
function renderReels(list = state.items) {
  if (!list.length) {
    reelsContainer.innerHTML = `<div class="empty-state"><p>لا توجد أخبار متاحة حالياً.</p></div>`;
    return;
  }

  reelsContainer.innerHTML = list
    .map((item, idx) => {
      const comp = COMPANIES[item.company] || COMPANIES.all;
      const cat = CATEGORIES[item.category] || CATEGORIES.release;
      const text = getDisplayText(item);
      const isSaved = state.savedIds.has(item.id);
      const ltrClass = text.isLtr ? "ltr-text" : "";

      const videoButton = item.videoUrl
        ? `<a class="btn-video" href="${escapeHtml(item.videoUrl)}" target="_blank" rel="noopener noreferrer">🎥 شاهد الفيديو</a>`
        : "";

      const thumbHtml = item.thumbnail
        ? `<img class="reel-thumb" src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy" onerror="this.remove()" />`
        : "";

      const personHtml = item.person
        ? `<button class="person-chip" onclick="filterByPerson('${escapeHtml(item.person)}')">👤 ${escapeHtml(item.person)}</button>`
        : "";

      return `
        <article class="reel-slide" data-id="${escapeHtml(item.id)}">
          <div class="reel-card" style="--company-color: ${comp.color}">
            <div class="reel-top-meta">
              <div class="badges-group">
                <span class="company-pill"><span class="company-dot"></span>${escapeHtml(comp.label)}</span>
                <span class="category-pill">${cat.icon} ${escapeHtml(cat.label)}</span>
              </div>
              <span class="time-label">${formatTimeAgo(item.publishedAt)}</span>
            </div>

            <div class="reel-body">
              ${thumbHtml}
              <h2 class="reel-title ${ltrClass}">${escapeHtml(text.title)}</h2>
              <p class="reel-summary ${ltrClass}">${escapeHtml(text.summary)}</p>
              ${personHtml}
            </div>

            <div class="reel-footer">
              <div class="source-row">
                <span>المصدر: ${escapeHtml(item.source)}</span>
                <span class="slide-counter">${idx + 1} / ${list.length}</span>
              </div>
              <div class="action-row">
                ${videoButton}
                <a class="btn-primary" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">اقرأ المصدر ↗</a>
                <button class="btn-icon-action ${isSaved ? "saved" : ""}" onclick="toggleSave('${escapeHtml(item.id)}')" title="حفظ الخبر" aria-label="حفظ">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                </button>
                <button class="btn-icon-action" onclick="shareItem('${escapeHtml(item.id)}')" title="مشاركة" aria-label="مشاركة">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

// Render Filter Chips
function renderFilterChips() {
  document.getElementById("filter-companies").innerHTML = Object.entries(COMPANIES)
    .map(
      ([id, c]) =>
        `<button class="chip ${state.filters.company === id ? "active" : ""}" onclick="setFilter('company','${id}')">${escapeHtml(c.label)}</button>`
    )
    .join("");

  document.getElementById("filter-people").innerHTML = PEOPLE.map(
    (p) =>
      `<button class="chip ${state.filters.person === p ? "active" : ""}" onclick="setFilter('person','${escapeHtml(p)}')">${escapeHtml(p)}</button>`
  ).join("");

  document.getElementById("filter-categories").innerHTML = Object.entries(CATEGORIES)
    .map(
      ([id, c]) =>
        `<button class="chip ${state.filters.category === id ? "active" : ""}" onclick="setFilter('category','${id}')">${c.icon ? c.icon + " " : ""}${escapeHtml(c.label)}</button>`
    )
    .join("");
}

function getFilteredItems() {
  const q = state.filters.query.trim().toLowerCase();
  return state.items.filter((item) => {
    if (state.filters.company !== "all" && item.company !== state.filters.company) return false;
    if (state.filters.person !== "الكل" && item.person !== state.filters.person) return false;
    if (state.filters.category !== "all" && item.category !== state.filters.category) return false;
    if (q) {
      const hay = `${item.title_ar || ""} ${item.summary_ar || ""} ${item.title_en} ${item.summary_en} ${item.source} ${item.person || ""} ${item.company}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderCompactList(container, items, emptyText) {
  if (!items.length) {
    container.innerHTML = `<div class="empty-state"><p>${emptyText}</p></div>`;
    return;
  }

  container.innerHTML = items
    .map((item) => {
      const comp = COMPANIES[item.company] || COMPANIES.all;
      const cat = CATEGORIES[item.category] || CATEGORIES.release;
      const text = getDisplayText(item);
      return `
        <article class="compact-card" style="--company-color: ${comp.color}" onclick="openInReels('${escapeHtml(item.id)}')">
          <div class="badges-group">
            <span class="company-pill"><span class="company-dot"></span>${escapeHtml(comp.label)}</span>
            <span class="category-pill">${cat.icon} ${escapeHtml(cat.label)}</span>
          </div>
          <h3 class="compact-title ${text.isLtr ? "ltr-text" : ""}">${escapeHtml(text.title)}</h3>
          <p class="compact-summary ${text.isLtr ? "ltr-text" : ""}">${escapeHtml(text.summary)}</p>
          <div class="compact-meta">
            <span>${escapeHtml(item.source)}${item.person ? " · 👤 " + escapeHtml(item.person) : ""}</span>
            <span>${formatTimeAgo(item.publishedAt)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderExplore() {
  renderFilterChips();
  const filtered = getFilteredItems();
  resultsCount.textContent = `${filtered.length} خبر`;

  const hasFilters =
    state.filters.company !== "all" ||
    state.filters.person !== "الكل" ||
    state.filters.category !== "all" ||
    state.filters.query.trim() !== "";
  resetFiltersBtn.classList.toggle("hidden", !hasFilters);

  renderCompactList(exploreList, filtered, "لا توجد نتائج مطابقة للفلاتر أو البحث الحالي.");
}

function renderSaved() {
  const savedItems = state.items.filter((i) => state.savedIds.has(i.id));
  const count = state.savedIds.size;
  savedCountDot.textContent = count;
  savedCountDot.classList.toggle("hidden", count === 0);
  clearSavedBtn.classList.toggle("hidden", savedItems.length === 0);
  renderCompactList(savedList, savedItems, "لم تحفظ أي أخبار بعد. اضغط على أيقونة الحفظ 🔖 في أي بطاقة لتجدها هنا.");
}

// Interactions
window.setFilter = (key, val) => {
  state.filters[key] = val;
  renderExplore();
};

window.filterByPerson = (personName) => {
  state.filters.person = personName;
  switchView("view-explore");
  renderExplore();
};

window.openInReels = (id) => {
  switchView("view-feed");
  const target = reelsContainer.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (target) target.scrollIntoView({ behavior: "smooth" });
};

window.toggleSave = (id) => {
  if (state.savedIds.has(id)) {
    state.savedIds.delete(id);
    showToast("تمت الإزالة من المحفوظات");
  } else {
    state.savedIds.add(id);
    showToast("تم الحفظ في المحفوظات");
  }
  localStorage.setItem("ai_pulse_saved", JSON.stringify([...state.savedIds]));
  renderReels();
  renderSaved();
};

window.shareItem = async (id) => {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  const text = getDisplayText(item);
  if (navigator.share) {
    try {
      await navigator.share({ title: text.title, text: text.summary, url: item.url });
      return;
    } catch {}
  }
  try {
    await navigator.clipboard.writeText(`${text.title}
${item.url}`);
    showToast("تم نسخ رابط الخبر");
  } catch {
    showToast("تعذر نسخ الرابط");
  }
};

function switchView(viewId) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === viewId));
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.toggle("active", n.dataset.target === viewId));
}

// Event Listeners
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.target));
});

langToggle.addEventListener("click", () => {
  state.lang = state.lang === "ar" ? "en" : "ar";
  localStorage.setItem("ai_pulse_lang", state.lang);
  langToggle.textContent = state.lang === "ar" ? "EN" : "ع";
  renderReels();
  renderExplore();
  renderSaved();
});

themeToggle.addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem("ai_pulse_theme", state.theme);
  document.body.classList.toggle("light-mode", state.theme === "light");
});

refreshBtn.addEventListener("click", () => loadNews(true));

searchInput.addEventListener("input", (e) => {
  state.filters.query = e.target.value;
  clearSearchBtn.classList.toggle("hidden", !state.filters.query);
  renderExplore();
});

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  state.filters.query = "";
  clearSearchBtn.classList.add("hidden");
  renderExplore();
});

resetFiltersBtn.addEventListener("click", () => {
  state.filters = { company: "all", person: "الكل", category: "all", query: "" };
  searchInput.value = "";
  clearSearchBtn.classList.add("hidden");
  renderExplore();
});

clearSavedBtn.addEventListener("click", () => {
  state.savedIds.clear();
  localStorage.setItem("ai_pulse_saved", "[]");
  renderReels();
  renderSaved();
  showToast("تم مسح المحفوظات");
});

// Init
if (state.theme === "light") document.body.classList.add("light-mode");
langToggle.textContent = state.lang === "ar" ? "EN" : "ع";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

loadNews(false);
