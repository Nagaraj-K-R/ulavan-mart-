"use client";

function isMobileViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 900;
}

function enhanceNotifications(root) {
  if (window.S?.page !== "notifs") return;

  const chips = root.querySelector(":scope > .chips");
  const markBtn = chips?.querySelector("button.btn");
  const h1 = root.querySelector(":scope > h1");
        
  if (h1 && markBtn && !root.querySelector(":scope > .m-notif-head")) {
    const head = document.createElement("div");
    head.className = "m-notif-head";
    h1.parentNode.insertBefore(head, h1);
    head.appendChild(h1);
    markBtn.classList.add("m-mark-read");
    head.appendChild(markBtn);
  }

  root.querySelectorAll(":scope > .card").forEach((card) => {
    if (card.querySelector(".nt")) {
      card.classList.add("m-notif-card");
    }
  });
}

function enhanceAccessPage(root) {
  if (window.S?.page !== "access") return;

  root.classList.add("m-access-page");

  root.querySelectorAll(":scope > .card").forEach((card) => {
    card.classList.add("m-access-card");

    const addBtn = card.querySelector('button[onclick*="pay2"]');
    if (addBtn) {
      addBtn.classList.add("m-access-cta");
    }

    const table = card.querySelector("table");
    if (table && !table.parentElement.classList.contains("m-pay-wrap")) {
      const wrap = document.createElement("div");
      wrap.className = "m-pay-wrap";
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    }

    if (table) {
      table.classList.add("m-pay-table");
      table.querySelectorAll("tr").forEach((row, rowIndex) => {
        if (rowIndex === 0 && row.querySelector("th")) {
          row.classList.add("m-pay-head-row");
          return;
        }
        row.classList.add("m-pay-row");
      });
    }
  });
}

function enhanceProductDetail(root) {
  if (window.S?.page !== "product") return;

  const azc = root.querySelector(".azc");
  if (!azc) return;

  const qtyChip = azc.querySelector(".pl");
  if (qtyChip?.parentElement) {
    qtyChip.parentElement.classList.add("m-qty-grid");
  }

  const rtl = azc.querySelector(":scope > .rtl");
  const firstHr = azc.querySelector(":scope > hr");
  if (rtl && firstHr && !azc.querySelector(":scope > .m-prod-badges")) {
    const badges = [];
    let cur = rtl.nextSibling;
    while (cur && cur !== firstHr) {
      if (cur.nodeType === 1 && (cur.matches("a") || cur.classList?.contains("tag"))) {
        badges.push(cur);
      }
      cur = cur.nextSibling;
    }
    if (badges.length) {
      const wrap = document.createElement("div");
      wrap.className = "m-prod-badges";
      rtl.after(wrap);
      badges.forEach((node) => wrap.appendChild(node));
    }
  }
}

function enhanceHome(root) {
  if (window.S?.page !== "home") return;

  root.querySelectorAll(":scope > .sx").forEach((heading) => {
    const nextGrid = heading.nextElementSibling;
    if (nextGrid?.classList.contains("grid") && nextGrid.children.length === 0) {
      heading.style.display = "none";
      nextGrid.style.display = "none";
    }
  });
}

function enhanceDiscover(root) {
  const sortBar = root.querySelector(".rs > .so");
  if (!sortBar) return;

  const sideChips = root.querySelector(".fside .ap");
  const clearAll = root.querySelector(".fside h4 a");

  if (!sortBar.querySelector(".m-sort-select-wrap")) {
    const wrap = document.createElement("div");
    wrap.className = "m-sort-select-wrap";

    const options = [
      ["rel", "Relevance"],
      ["moq", "MOQ – Low to High"],
      ["moqd", "MOQ – High to Low"],
      ["av", "Availability"],
    ];
    const currentSort =
      typeof window.__getBuyerSort === "function"
        ? window.__getBuyerSort()
        : (window.S?.sort || "rel");
    const currentLabel =
      (options.find(([val]) => val === currentSort) || options[0])[1];

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "m-sort-select";
    trigger.setAttribute("aria-label", "Sort products");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML =
      `<span class="m-sort-label">${currentLabel}</span>` +
      `<svg class="m-sort-chev" viewBox="0 0 20 20" fill="none" aria-hidden="true">` +
      `<path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` +
      `</svg>`;

    const menu = document.createElement("div");
    menu.className = "m-sort-menu";
    menu.setAttribute("role", "listbox");

    options.forEach(([val, label]) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = `m-sort-opt${val === currentSort ? " is-active" : ""}`;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", val === currentSort ? "true" : "false");
      item.textContent = label;
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        wrap.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
        if (typeof window.__setBuyerSort === "function") {
          window.__setBuyerSort(val);
        } else {
          if (window.S) window.S.sort = val;
          if (typeof window.render === "function") window.render();
        }
      });
      menu.appendChild(item);
    });

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !wrap.classList.contains("is-open");
      wrap.classList.toggle("is-open", willOpen);
      trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    if (!window.__M_SORT_OUTSIDE__) {
      window.__M_SORT_OUTSIDE__ = true;
      document.addEventListener("click", () => {
        document.querySelectorAll(".m-sort-select-wrap.is-open").forEach((el) => {
          el.classList.remove("is-open");
          const btn = el.querySelector(".m-sort-select");
          if (btn) btn.setAttribute("aria-expanded", "false");
        });
      });
    }

    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    const sortLabel = sortBar.querySelector("span, b, label");
    if (sortLabel) {
      sortLabel.after(wrap);
    } else {
      sortBar.prepend(wrap);
    }
  }

  if (sortBar && sideChips && !root.querySelector(".rs > .m-active-filters")) {
    const strip = document.createElement("div");
    strip.className = "ap m-active-filters";
    strip.innerHTML = sideChips.innerHTML;
    if (clearAll) {
      strip.insertAdjacentHTML("beforeend", clearAll.outerHTML);
    }
    sortBar.after(strip);
  }
}

function closeSelectSheet() {
  const existing = document.getElementById("m-sel-sheet");
  if (existing) existing.remove();
  if (window.__M_SEL_ESC__) {
    document.removeEventListener("keydown", window.__M_SEL_ESC__);
    window.__M_SEL_ESC__ = null;
  }
}

function openSelectSheet(select, btnLabel) {
  closeSelectSheet();

  const backdrop = document.createElement("div");
  backdrop.id = "m-sel-sheet";
  backdrop.className = "m-sel-backdrop";

  const sheet = document.createElement("div");
  sheet.className = "m-sel-panel";

  const fieldLabel =
    select.closest("div")?.querySelector("label")?.textContent?.trim() || "Choose an option";

  const head = document.createElement("div");
  head.className = "m-sel-head";
  const title = document.createElement("b");
  title.textContent = fieldLabel;
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "m-sel-close";
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.textContent = "✕";
  closeBtn.addEventListener("click", closeSelectSheet);
  head.append(title, closeBtn);

  const list = document.createElement("div");
  list.className = "m-sel-list";

  Array.from(select.options).forEach((opt, idx) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `m-sel-opt${idx === select.selectedIndex ? " on" : ""}`;

    const textSpan = document.createElement("span");
    textSpan.textContent = opt.textContent;
    const check = document.createElement("span");
    check.className = "m-sel-ck";
    check.textContent = idx === select.selectedIndex ? "✓" : "";

    item.append(textSpan, check);
    item.addEventListener("click", () => {
      select.selectedIndex = idx;
      select.value = opt.value;
      btnLabel.textContent = opt.textContent;
      closeSelectSheet();
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    list.appendChild(item);
  });

  sheet.append(head, list);
  backdrop.appendChild(sheet);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeSelectSheet();
  });

  window.__M_SEL_ESC__ = (e) => {
    if (e.key === "Escape") closeSelectSheet();
  };
  document.addEventListener("keydown", window.__M_SEL_ESC__);

  document.body.appendChild(backdrop);
}

function enhanceMobileSelects(container) {
  container.querySelectorAll("select").forEach((select) => {
    if (select.dataset.mSelBound === "1") return;
    select.dataset.mSelBound = "1";

    const wrap = document.createElement("div");
    wrap.className = "m-sel-wrap";
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add("m-sel-native");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "m-sel-btn";
    const span = document.createElement("span");
    span.textContent = select.options[select.selectedIndex]?.textContent || "Select";
    btn.appendChild(span);

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openSelectSheet(select, span);
    });

    wrap.appendChild(btn);
  });
}

function enhanceEnquiries(root) {
  if (window.S?.page !== "enquiries") return;

  const viewBtn = root.querySelector(".chp .btn");
  if (viewBtn && window.innerWidth <= 420) {
    viewBtn.textContent = "View";
    viewBtn.setAttribute("aria-label", "View product");
  }
}

function enhanceProfile(root) {
  if (window.S?.page !== "profile") return;

  root.classList.add("m-profile-page");

  const grid = root.querySelector(".pibi-profile-grid");
  if (grid && !root.querySelector(".m-prof-seg")) {
    const seg = document.createElement("div");
    seg.className = "m-prof-seg";
    const tabs = [
      { id: "details", label: "Details" },
      { id: "plan", label: "My Plan" },
      { id: "settings", label: "Settings" },
    ];
    const activeTab = window.__M_PROF_TAB__ || "details";
    const setTab = (tabId) => {
      window.__M_PROF_TAB__ = tabId;
      grid.classList.remove("m-tab-details", "m-tab-plan", "m-tab-settings");
      grid.classList.add(`m-tab-${tabId}`);
      seg.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("on", b.dataset.tab === tabId);
      });
    };

    tabs.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.tab = t.id;
      btn.textContent = t.label;
      btn.addEventListener("click", () => setTab(t.id));
      seg.appendChild(btn);
    });

    grid.before(seg);
    setTab(activeTab);
  }

  enhanceMobileSelects(root);
}

function enhanceMobileFooter() {
  const footer = document.querySelector("footer");
  if (!footer || footer.dataset.mFooterBound === "1") return;
  footer.dataset.mFooterBound = "1";

  const cols = footer.querySelectorAll(".in > div");
  cols.forEach((col, idx) => {
    const heading = col.querySelector("h5");
    const hasLinks = col.querySelectorAll("a").length > 0;
    if (!heading || !hasLinks) {
      col.classList.add("m-footer-brand");
      return;
    }
    col.classList.add("m-footer-acc");
    if (idx === 0) col.classList.add("m-open");
    heading.setAttribute("role", "button");
    heading.setAttribute("tabindex", "0");
    const toggle = () => {
      if (window.innerWidth > 640) return;
      col.classList.toggle("m-open");
    };
    heading.addEventListener("click", toggle);
    heading.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });
  });
}

export function enhanceBuyerView() {
  if (typeof window === "undefined") return;
  const root = document.getElementById("v");
  if (!root) return;

  root.classList.remove("m-access-page", "m-profile-page");
  closeSelectSheet();
  enhanceHome(root);
  enhanceMobileFooter();

  if (isMobileViewport()) {
    enhanceNotifications(root);
    enhanceAccessPage(root);
    enhanceProductDetail(root);
    enhanceDiscover(root);
    enhanceEnquiries(root);
    enhanceProfile(root);
  }
}

export function enhanceBuyerModal() {
  if (typeof window === "undefined" || !isMobileViewport()) return;
  const mb = document.getElementById("mb");
  if (!mb) return;

  enhanceMobileSelects(mb);

  const slotRow = mb.querySelector(".slot > div:first-child");
  if (slotRow) {
    slotRow.classList.add("m-slot-row");
  }
}
