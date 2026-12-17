"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSessionUser, getSellerVerificationState } from "@/services/sessionAuth";
import "./seller-home.css";
import { SELLER_HOME_HTML } from "./sellerHomeHtml";

export default function SellerHomeClient() {
  const containerRef = useRef(null);
  const router = useRouter();
  const sessionUser = useSessionUser();
  const [liveUser, setLiveUser] = useState(null);

  useEffect(() => {
    let active = true;
    const token =
      (typeof window !== "undefined" &&
        (sessionStorage.getItem("ulavan_auth_token") ||
          localStorage.getItem("ulavan_auth_token"))) ||
      "";
    if (!token) return;

    const headers = {
      Authorization: `Bearer ${token}`,
      "Cache-Control": "no-cache, no-store, must-revalidate",
    };

    Promise.all([
      fetch("/api/user/me", { headers, cache: "no-store" }).catch(() => null),
      fetch("/api/v1/seller/profile", { headers, cache: "no-store" }).catch(() => null),
    ]).then(async ([userRes, sellerRes]) => {
      if (!active) return;
      const uJson = userRes && userRes.ok ? await userRes.json().catch(() => null) : null;
      const sJson = sellerRes && sellerRes.ok ? await sellerRes.json().catch(() => null) : null;
      const userData = uJson?.data || uJson?.user || uJson || null;
      const sellerObj =
        sJson?.data?.seller ||
        sJson?.data?.profile ||
        sJson?.data ||
        sJson?.seller ||
        sJson?.profile ||
        null;

      if (userData || sellerObj) {
        setLiveUser((prev) => ({
          ...(prev || sessionUser || {}),
          ...(userData || {}),
          sellerStatus:
            sellerObj?.status ||
            sellerObj?.verificationStatus ||
            userData?.sellerStatus ||
            prev?.sellerStatus,
          sellerData: {
            ...(userData?.sellerData || {}),
            ...(sellerObj || {}),
          },
        }));
      }
    });

    return () => {
      active = false;
    };
  }, [sessionUser]);

  const verification = getSellerVerificationState(liveUser || sessionUser);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const cleanups = [];

    // 1. Page 3 counters
    const counters = root.querySelectorAll(".count-up[data-target]");
    if (counters.length) {
      const formatNumber = (value) => Math.round(value).toLocaleString("en-IN");
      const finishCounter = (el) => {
        const target = Number(el.dataset.target);
        el.textContent = `${el.dataset.prefix || ""}${formatNumber(target)}${el.dataset.suffix || ""}`;
        el.dataset.counted = "true";
      };
      const animateCounter = (el) => {
        if (el.dataset.counted === "true") return;
        const target = Number(el.dataset.target);
        const prefix = el.dataset.prefix || "";
        const suffix = el.dataset.suffix || "";
        const duration = 1500;
        const startTime = performance.now();
        el.dataset.counted = "true";
        const frame = (now) => {
          const progress = Math.min((now - startTime) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 4);
          el.textContent = `${prefix}${formatNumber(target * eased)}${suffix}`;
          if (progress < 1) requestAnimationFrame(frame);
          else finishCounter(el);
        };
        el.textContent = `${prefix}0${suffix}`;
        requestAnimationFrame(frame);
      };

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        counters.forEach(finishCounter);
      } else if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                animateCounter(entry.target);
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.35 }
        );
        counters.forEach((c) => observer.observe(c));
        cleanups.push(() => observer.disconnect());
      } else {
        counters.forEach(animateCounter);
      }
    }

    // 2. Interactive Seller Tools laptop showcase
    const tabs = Array.from(root.querySelectorAll(".tools-tab"));
    const panel = root.querySelector("#tools-panel");
    const content = root.querySelector("#tools-preview-content");
    if (tabs.length && panel && content) {
      const views = {
        catalog: {
          title: "Product catalogue",
          subtitle: "Manage your products and listings",
          button: "+ Add product",
          href: "/seller/products/add",
          stats: [
            ["Product types", "5 groups", "Flexible categories"],
            ["Listing details", "Images", "Specs and availability"],
            ["Seller actions", "Manage", "Add · edit · update"],
          ],
          heading: "Recently updated products",
          pill: "Product listings",
          rows: [
            ["✦", "Organic Turmeric", "Organic", "Available"],
            ["◈", "Raw Cashew Nuts", "Raw material", "Available"],
            ["❋", "Coconut Oil", "Value-added", "Available"],
          ],
        },
        enquiries: {
          title: "Product discovery",
          subtitle: "How buyers explore your products",
          button: "Explore listings",
          href: "/seller/products",
          stats: [
            ["Search by", "Product", "Name or category"],
            ["Filter by", "Details", "Origin · grade · MOQ"],
            ["Discover", "Sellers", "Relevant products"],
          ],
          heading: "Product information buyers can review",
          pill: "Discovery details",
          rows: [
            ["01", "Product category", "Agricultural", "Browse"],
            ["02", "Specifications", "Grade · Origin", "Compare"],
            ["03", "Availability", "MOQ · Quantity", "Review"],
          ],
        },
        plan: {
          title: "Seller subscription",
          subtitle: "Your seller access at a glance",
          button: "View payment records",
          href: "/seller/subscription",
          stats: [
            ["Seller plan", "₹365", "Per month"],
            ["Access", "Seller", "Product showcase"],
            ["Payments", "Track", "Payment records"],
          ],
          heading: "Subscription information",
          pill: "Seller access",
          rows: [
            ["✓", "Seller subscription", "₹365 / month", "Initial plan"],
            ["✓", "Product showcase", "Eligible products", "Platform access"],
            ["✓", "Payment record", "Transaction details", "Maintained"],
          ],
        },
      };

      let displayedKey = null;
      let transitionTimer = null;
      let playTimer = null;
      const laptop = panel.closest(".laptop-stage") || panel.closest(".laptop-screen") || panel;

      const updateView = (key) => {
        displayedKey = key;
        const activeIndex = Math.max(0, tabs.findIndex((t) => t.dataset.tool === key));
        const rail = root.querySelector(".tools-tabs");
        if (rail) rail.style.setProperty("--rail-progress", `${((activeIndex + 1) / tabs.length) * 100}%`);
        const view = views[key] || views.catalog;
        panel.setAttribute("aria-labelledby", `tools-tab-${key}`);
        content.innerHTML = `
          <div class="preview-title-row"><div><h3>${view.title}</h3><span class="preview-small">${view.subtitle}</span></div><button class="preview-primary" data-route="${view.href}" type="button">${view.button}</button></div>
          <div class="preview-grid">${view.stats.map((s) => `<div class="preview-stat"><small>${s[0]}</small><strong>${s[1]}</strong><em>${s[2]}</em></div>`).join("")}</div>
          <div class="preview-content-card"><div class="preview-content-head"><span>${view.heading}</span><span class="preview-pill">${view.pill}</span></div>
          ${view.rows.map((r) => `<div class="product-row"><span class="product-thumb">${r[0]}</span><strong>${r[1]}</strong><span>${r[2]}</span><span><i class="status-dot"></i>${r[3]}</span></div>`).join("")}
          </div>`;
        const actionBtn = content.querySelector(".preview-primary");
        if (actionBtn) {
          actionBtn.addEventListener("click", () => router.push(view.href));
        }
        tabs.forEach((tab) => {
          const active = tab.dataset.tool === key;
          tab.setAttribute("aria-selected", active ? "true" : "false");
          tab.classList.toggle("is-active", active);
          tab.tabIndex = active ? 0 : -1;
        });
      };

      const render = (key) => {
        clearTimeout(transitionTimer);
        tabs.forEach((tab) => {
          const active = tab.dataset.tool === key;
          tab.setAttribute("aria-selected", String(active));
          tab.classList.toggle("is-active", active);
          tab.tabIndex = active ? 0 : -1;
        });
        if (key === displayedKey) {
          laptop.classList.remove("tools-fading");
          return;
        }
        if (displayedKey === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          updateView(key);
          return;
        }
        laptop.classList.add("tools-fading");
        transitionTimer = setTimeout(() => {
          updateView(key);
          laptop.classList.remove("tools-fading");
        }, 380);
      };

      const play = (manual = false) => {
        clearTimeout(playTimer);
        playTimer = setTimeout(() => {
          const current = tabs.findIndex((tab) => tab.classList.contains("is-active"));
          render(tabs[(current + 1) % tabs.length].dataset.tool);
          play();
        }, manual ? 6000 : 2500);
      };

      tabs.forEach((tab, index) => {
        const onClick = () => {
          render(tab.dataset.tool);
          play(true);
        };
        const onKeyDown = (event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const next = (index + (event.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length;
          tabs[next].focus();
          render(tabs[next].dataset.tool);
          play(true);
        };
        tab.addEventListener("click", onClick);
        tab.addEventListener("keydown", onKeyDown);
        cleanups.push(() => {
          tab.removeEventListener("click", onClick);
          tab.removeEventListener("keydown", onKeyDown);
        });
      });

      render("catalog");
      play();
      cleanups.push(() => {
        clearTimeout(transitionTimer);
        clearTimeout(playTimer);
      });
    }

    // 3. FAQ accordion + View all
    const faqList = root.querySelector("#faq-list");
    const faqToggle = root.querySelector("#faq-view-all");
    if (faqList && faqToggle) {
      const extras = Array.from(faqList.querySelectorAll(".faq-extra"));
      let expanded = false;
      const updateFaq = () => {
        extras.forEach((item) => {
          item.hidden = !expanded;
        });
        faqToggle.setAttribute("aria-expanded", String(expanded));
        faqToggle.innerHTML = expanded
          ? 'Show less <span aria-hidden="true">↑</span>'
          : 'View all <span aria-hidden="true">→</span>';
        faqToggle.hidden = extras.length === 0;
      };
      const onFaqToggleClick = () => {
        expanded = !expanded;
        updateFaq();
      };
      const onDetailsToggle = (event) => {
        if (event.target.tagName === "DETAILS" && event.target.open) {
          faqList.querySelectorAll("details[open]").forEach((other) => {
            if (other !== event.target) other.open = false;
          });
        }
      };
      faqToggle.addEventListener("click", onFaqToggleClick);
      faqList.addEventListener("toggle", onDetailsToggle, true);
      updateFaq();
      cleanups.push(() => {
        faqToggle.removeEventListener("click", onFaqToggleClick);
        faqList.removeEventListener("toggle", onDetailsToggle, true);
      });
    }

    // 4. Phone tile grid rotation
    const phoneGrid = root.querySelector(".phone-tile-grid");
    if (phoneGrid && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let visible = false;
      const io = new IntersectionObserver((e) => {
        visible = e[0].isIntersecting;
      });
      io.observe(phoneGrid);
      const tileTimer = setInterval(() => {
        if (visible && phoneGrid.firstElementChild) {
          phoneGrid.append(phoneGrid.firstElementChild);
        }
      }, 2400);
      cleanups.push(() => {
        io.disconnect();
        clearInterval(tileTimer);
      });
    }

    // 5. Interactive phone bottom tabs
    root.querySelectorAll(".new-phone .mock-bottom").forEach((nav) => {
      const onNavClick = (e) => {
        const selected = e.target.closest(".mock-tab");
        if (!selected || !nav.contains(selected)) return;
        nav.querySelectorAll(".mock-tab").forEach((tab) => {
          const active = tab === selected;
          tab.classList.toggle("active", active);
          tab.setAttribute("aria-pressed", String(active));
        });
      };
      nav.addEventListener("click", onNavClick);
      cleanups.push(() => nav.removeEventListener("click", onNavClick));
    });

    const getStartSellingRoute = () => {
      if (verification.isActiveSeller) return "/seller/dashboard";
      if (verification.isPaymentRequested) return "/onboarding?role=seller&step=5";
      if (verification.isOnboarded) return "/onboarding?role=seller&step=4";
      return "/onboarding?role=seller&step=1";
    };

    // 6. Wire Seller CTAs to live Next.js routes (new sellers -> 5-step onboarding, active/paid sellers -> dashboard)
    const routeBindings = [
      ['[data-start-selling="true"]', getStartSellingRoute()],
      [".closing-button", getStartSellingRoute()],
      [".footer-start-button", getStartSellingRoute()],
      ['a[aria-label*="Start Selling Today"]', getStartSellingRoute()],
      [
        'a[aria-label*="List Your Products"]',
        verification.isActiveSeller ? "/seller/products/add" : getStartSellingRoute(),
      ],
      [
        'a[aria-label*="Add Product Details"]',
        verification.isActiveSeller ? "/seller/products/add" : getStartSellingRoute(),
      ],
      [
        'a[aria-label*="Get Buyer Inquiries"]',
        verification.isActiveSeller ? "/seller/enquiries" : getStartSellingRoute(),
      ],
    ];
    routeBindings.forEach(([sel, route]) => {
      root.querySelectorAll(sel).forEach((el) => {
        const onClick = (e) => {
          e.preventDefault();
          router.push(route);
        };
        el.addEventListener("click", onClick);
        cleanups.push(() => el.removeEventListener("click", onClick));
      });
    });

    const helpLinks = root.querySelectorAll(".help-wave-card a");
    if (helpLinks[2]) {
      const onPlanLink = () => {
        root.querySelector('[data-tool="plan"]')?.click();
      };
      helpLinks[2].addEventListener("click", onPlanLink);
      cleanups.push(() => helpLinks[2].removeEventListener("click", onPlanLink));
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [
    router,
    verification.isActiveSeller,
    verification.isPaymentRequested,
    verification.isOnboarded,
  ]);

  return (
    <div className="w-full overflow-x-hidden bg-[#fbfaef]">
      <div
        ref={containerRef}
        className="seller-home-page"
        dangerouslySetInnerHTML={{ __html: SELLER_HOME_HTML }}
      />
    </div>
  );
}
