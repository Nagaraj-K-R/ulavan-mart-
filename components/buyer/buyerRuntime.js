import { buyerScripts } from "@/data/buyerScripts";
import { enhanceBuyerModal, enhanceBuyerView } from "@/components/buyer/buyerMobileEnhancements";
import { createBuyerBackendBridge } from "@/components/buyer/buyerDataBridge";

const BUYER_LIVE_ADAPTER_SCRIPT = String.raw`
(function () {
  // SECURITY (C-02): Strict HTML entity escaping (& < > " ') and safe URL sanitizer
  var strictEsc = function (v) {
    return String(v === undefined || v === null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };
  var esc = strictEsc;
  window.esc = strictEsc;
  window.safeUrl = function (u) {
    var s = String(u === undefined || u === null ? "" : u).trim();
    if (!s) return "";
    if (s.charAt(0) === "/" && s.charAt(1) !== "/") return s;
    if (/^https?:\/\//i.test(s)) return s;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)) return s;
    return "";
  };

  var B = window.__BUYER_BACKEND__;
  if (!B) return;

  // Clear mock seed arrays/objects & legacy localStorage prototype keys
  try {
    [
      "sv", "en", "rd", "x_bot", "x_py", "x_nl", "x_ur2", "x_ch2", "x_pk", "x_rc",
      "x_loc", "x_la", "ulavan_rv_helpful_v1", "ulavan_rv_images_v1",
      "pibi_saved_ids", "pibi_seen_enq_notifs", "ulavan_buyer_cat_max_kg"
    ].forEach(function (k) {
      localStorage.removeItem(k);
    });
  } catch (e) {}

  var memBuyerState = {};
  var memHelpfulMap = {};
  var memRvImagesMap = {};
  var memPibiSavedIds = [];
  var memSeenEnqNotifs = {};

  CAT.splice(0, CAT.length);
  CD.splice(0, CD.length);
  P.splice(0, P.length);
  PS.splice(0, PS.length);
  Object.keys(SEL).forEach(function (k) { delete SEL[k]; });
  Object.keys(X).forEach(function (k) { delete X[k]; });
  Object.keys(IMG).forEach(function (k) { delete IMG[k]; });
  Object.keys(FM).forEach(function (k) { delete FM[k]; });
  if (typeof RT !== "undefined") Object.keys(RT).forEach(function (k) { delete RT[k]; });
  window.R = function (id) {
    return (typeof RT !== "undefined" && RT[id]) ? RT[id] : [0, 0];
  };

  S.saved = [];
  S.enq = [];
  S.ch = {};
  S.ur = [];
  S.nl = [];
  S.py = [];
  S.pk = 0;
  S.unlockedSellers = [];
  S.slotsLimit = 10;
  S.daysRemaining = 365;
  S.userProfile = null;
  S.enqIdByProduct = {};
  S.reviewAccessByProduct = {};
  S._hydrated = false;

  var fmtDate = function (dt) {
    if (!dt) return "Recent";
    try {
      return new Date(dt).toLocaleDateString("en-IN", { dateStyle: "medium" });
    } catch (e) {
      return "Recent";
    }
  };

  var fmtTime = function (dt) {
    if (!dt) return "Just now";
    try {
      return new Date(dt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "Just now";
    }
  };

  var fmtEnqStatus = function (st) {
    var u = String(st || "SENT").toUpperCase();
    if (u === "RESPONDED") return "Responded";
    if (u === "SEEN") return "Seen";
    return "Sent";
  };

  window.sellersUsed = function () {
    return new Set(S.unlockedSellers || []);
  };

  window.cap = function () {
    return Number(S.slotsLimit || 10);
  };

  window.persist = function () {
    ["loc", "la", "rc"].forEach(function (k) {
      if (S[k] !== undefined) memBuyerState[k] = S[k];
    });
  };

  window.save = function () {};

  window.sv = async function (id) {
    var idx = S.saved.indexOf(id);
    if (idx < 0) S.saved.push(id);
    else S.saved.splice(idx, 1);
    render();
    var res = await B.toggleSaved(id).catch(function () { return null; });
    if (res && res.success && Array.isArray(res.raw ? res.raw.savedProductIds : res.data && res.data.savedProductIds)) {
      S.saved = res.raw ? res.raw.savedProductIds : res.data.savedProductIds;
      render();
    } else if (res && res.success === false) {
      toast(res.error || "Please log in as Buyer to save products.");
    }
  };

  window.botChips = function () {
    return [
      "Share best price",
      "Send certificate details",
      "Can you send a sample?",
      "Delivery to " + (S.loc && S.loc[0] !== "All India" ? S.loc[0] : "my city"),
    ];
  };

  window.botPh = function (id, sn) {
    return "Message " + (sn || "Seller");
  };

  window.openMonthlyRenewalModal = function () {
    var annualPrice = (S.planPrices && S.planPrices.buyerAnnual) ? Number(S.planPrices.buyerAnnual) : 365;
    var annualSlots = (S.planPrices && S.planPrices.buyerAnnualSlots) ? Number(S.planPrices.buyerAnnualSlots) : 10;
    var topupPrice = (S.planPrices && S.planPrices.buyerTopup10) ? Number(S.planPrices.buyerTopup10) : 10;
    var topupSlots = (S.planPrices && S.planPrices.buyerTopupSlots) ? Number(S.planPrices.buyerTopupSlots) : 10;
    open_(
      '<h3 style="margin:0 0 6px;color:#CC0C39">Annual Plan Expired</h3>' +
        '<p class=mt style="margin-bottom:12px">Your 1-year Buyer access plan has expired. Renew to continue contacting and messaging new sellers.</p>' +
        '<div class=card style="background:var(--bg);margin-bottom:12px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center"><b>Buyer Annual Plan (1 Year)</b><b>₹' + annualPrice + '</b></div>' +
          '<p class=mt style="margin:6px 0 0">Includes <b>' + annualSlots + ' Seller slots</b> valid for <b>1 year (365 days)</b> from today. Add ' + topupSlots + ' more Sellers anytime for ₹' + topupPrice + '.</p>' +
        '</div>' +
        '<div class=row><button class=btn onclick="close_()">Later</button><button class="btn pr" ' + GB + ' onclick="window.startMonthlyRenewal()">Pay ₹' + annualPrice + ' &amp; Renew</button></div>',
      "460px"
    );
  };

  window.startMonthlyRenewal = function () {
    var annualPrice = (S.planPrices && S.planPrices.buyerAnnual) ? Number(S.planPrices.buyerAnnual) : 365;
    open_('<div class=pw><div class=sp></div><b>Connecting to Razorpay…</b><p class=mt>Complete ₹' + annualPrice + ' annual plan renewal</p></div>', "440px");
    var buyerUser = S.userProfile ? S.userProfile.user : null;
    B.renewMonthlyPlan({
      buyerUser: buyerUser,
      onSuccess: async function (info) {
        await window.__BUYER_HYDRATE__();
        render();
        open_(
          '<div class=pw><div class=ok>✓</div><h3>Annual Plan Renewed!</h3><p class=mt>10 Seller slots active for 1 year (365 days) · Ref ' + esc(info.transactionId || "") + '</p>' +
            '<div class=row><button class="btn pr" onclick="close_()">Continue</button></div></div>',
          "440px"
        );
      },
      onError: function (errMsg) {
        close_();
        if (errMsg) toast(errMsg);
      },
    });
  };

  window.__showSellerContactCard = function (id) {
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;
    var sid = p[3];
    var sArr = (typeof SEL !== "undefined" && SEL[sid]) || ["Verified Seller", "Seller", "Tamil Nadu"];
    var cMap = window.__SELLER_CONTACTS__ || {};
    var cInfo = cMap[sid] || {};
    var sellerName = cInfo.name || sArr[0] || "Verified Seller";
    var sellerPhone = cInfo.phone || "—";
    var sellerEmail = cInfo.email || "—";
    var sellerLocation = cInfo.location || sArr[2] || "Tamil Nadu";

    var rowStyle = "display:flex;align-items:center;gap:14px;padding:10px 4px;";
    var iconBoxStyle = "width:40px;height:40px;border-radius:12px;background:#F1F8E9;color:#4B7F0F;display:flex;align-items:center;justify-content:center;flex:none;";

    open_(
      '<div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid #EDF2E7;margin-bottom:12px">' +
        '<div style="display:flex;align-items:center;gap:12px">' +
          '<div style="width:42px;height:42px;border-radius:12px;background:#F1F8E9;color:#4B7F0F;display:flex;align-items:center;justify-content:center;flex:none">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>' +
          '</div>' +
          '<div>' +
            '<h3 style="margin:0;font-size:20px;font-weight:800;color:#0B311E">Contact Details</h3>' +
            '<div style="font-size:13px;color:#4B5563;margin-top:2px">Get in touch with the seller directly.</div>' +
          '</div>' +
        '</div>' +
        '<button type="button" onclick="close_()" aria-label="Close" style="width:32px;height:32px;border-radius:10px;border:1px solid #E5E7EB;background:#fff;color:#4B5563;cursor:pointer;font-size:16px;font-weight:700">×</button>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:4px">' +
        '<div style="' + rowStyle + '">' +
          '<div style="' + iconBoxStyle + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>' +
          '<div><div style="font-size:12px;color:#6B7280;font-weight:500">Seller Name</div><div style="font-size:15px;font-weight:700;color:#111827;margin-top:1px">' + esc(sellerName) + '</div></div>' +
        '</div>' +
        '<div style="' + rowStyle + '">' +
          '<div style="' + iconBoxStyle + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></div>' +
          '<div><div style="font-size:12px;color:#6B7280;font-weight:500">Mobile Number</div><div id="pibiContactMobile" style="font-size:15px;font-weight:700;color:#111827;margin-top:1px">' + esc(sellerPhone) + '</div></div>' +
        '</div>' +
        '<div style="' + rowStyle + '">' +
          '<div style="' + iconBoxStyle + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></div>' +
          '<div><div style="font-size:12px;color:#6B7280;font-weight:500">Email</div><div id="pibiContactEmail" style="font-size:15px;font-weight:700;color:#111827;margin-top:1px">' + esc(sellerEmail) + '</div></div>' +
        '</div>' +
        '<div style="' + rowStyle + '">' +
          '<div style="' + iconBoxStyle + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg></div>' +
          '<div><div style="font-size:12px;color:#6B7280;font-weight:500">Location</div><div id="pibiContactLocation" style="font-size:15px;font-weight:700;color:#111827;margin-top:1px">' + esc(sellerLocation) + '</div></div>' +
        '</div>' +
      '</div>',
      "460px"
    );

    if ((sellerPhone === "—" || sellerEmail === "—") && B && typeof B.fetchProductDetail === "function") {
      B.fetchProductDetail(id).then(function (res) {
        var prod = res && res.product;
        if (!prod || typeof prod !== "object") return;
        var sObj = (prod.seller && typeof prod.seller === "object") ? prod.seller : {};
        var uObj = (sObj.user && typeof sObj.user === "object") ? sObj.user : {};
        var resolvedPhone =
          prod.sellerMobile || prod.sellerPhone || prod.mobileNumber || prod.phone || prod.mobile ||
          sObj.mobile || sObj.phone || sObj.mobileNumber || uObj.mobile || uObj.phone || "";
        var resolvedEmail =
          prod.sellerEmail || prod.email || sObj.email || uObj.email || "";
        var resolvedLoc =
          prod.sellerDistrict || sObj.district || (prod.originLocation && prod.originLocation.placeOfOrigin) || sellerLocation;

        window.__SELLER_CONTACTS__ = window.__SELLER_CONTACTS__ || {};
        window.__SELLER_CONTACTS__[sid] = {
          name: sellerName,
          phone: resolvedPhone || cInfo.phone || "",
          email: resolvedEmail || cInfo.email || "",
          location: resolvedLoc,
        };

        var mobEl = document.getElementById("pibiContactMobile");
        var emlEl = document.getElementById("pibiContactEmail");
        var locEl = document.getElementById("pibiContactLocation");
        if (mobEl && resolvedPhone) mobEl.textContent = resolvedPhone;
        if (emlEl && resolvedEmail) emlEl.textContent = resolvedEmail;
        if (locEl && resolvedLoc) locEl.textContent = resolvedLoc;
      }).catch(function () {});
    }
  };

  window.__confirmKgGateAndShowContact = async function (id) {
    window.__KG_GATE_CONFIRMED__ = window.__KG_GATE_CONFIRMED__ || {};
    window.__KG_GATE_CONFIRMED__[id] = true;
    var p = P.find(function (x) { return x[0] == id; });
    if (p && B && typeof B.unlockSellerAccess === "function") {
      var unlockRes = await B.unlockSellerAccess({
        sellerId: p[3],
        productId: id,
      }).catch(function () { return null; });

      if (unlockRes && !unlockRes.success) {
        var errCode = unlockRes.raw && unlockRes.raw.code;
        if (errCode === "BUYER_PLAN_EXPIRED") {
          close_();
          return window.openMonthlyRenewalModal();
        }
        if (errCode === "SELLER_SLOTS_EXHAUSTED") {
          close_();
          return window.pay1(id);
        }
        return toast(unlockRes.error || "Unable to unlock seller contact details.");
      }

      var accessData = unlockRes && (unlockRes.data || (unlockRes.raw && unlockRes.raw.data));
      if (accessData && typeof accessData === "object") {
        if (Array.isArray(accessData.unlockedSellerIds)) {
          S.unlockedSellers = accessData.unlockedSellerIds;
        }
        if (accessData.sellerSlotsLimit != null) {
          S.slotsLimit = Number(accessData.sellerSlotsLimit || 10);
        }
        if (accessData.daysRemaining != null) {
          S.daysRemaining = Number(accessData.daysRemaining);
        }
        if (accessData.isExpired != null) {
          S.isExpired = Boolean(accessData.isExpired);
        }
        render();
      }
    }
    if (p && B && typeof B.recordQuantityAccess === "function") {
      var rawMoqQtyConfirm = Number(p[6] || 0);
      var moqUnitConfirm = normalizeQtyUnit(p[11] || "kg");
      var lc = checkBuyerCategoryLimit(rawMoqQtyConfirm, moqUnitConfirm);
      await recordQtyAccessEvent(p, id, lc, rawMoqQtyConfirm, moqUnitConfirm, "CONTACT_SELLER_POPUP");
    }
    close_();
    window.__showSellerContactCard(id);
  };

  window.openContactSeller = function (id) {
    if (window.__BUYER_PRE_ONBOARD_ONLY__) {
      window.location.assign("/onboarding?role=buyer&step=1");
      return;
    }
    var u = typeof B.getSessionUser === "function" ? B.getSessionUser() : null;
    if (u && !u.buyerPaid) {
      var step = (u.hasBuyerDraft || u.buyerOnboarded) ? 4 : 1;
      window.location.href = "/onboarding?role=buyer&step=" + step;
      return;
    }
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;
    var curBuyerUid = (u && (u.id || u.userId)) || (S.userProfile && S.userProfile.user && (S.userProfile.user.id || S.userProfile.user.userId)) || "";
    if (curBuyerUid && String(p[3]) === String(curBuyerUid)) {
      toast("This is your own product listing.");
      return;
    }

    var dup = sellersUsed().has(p[3]);
    if (S.isExpired && !dup) {
      return window.openMonthlyRenewalModal();
    }
    var usedCnt = sellersUsed().size;
    var capCnt = window.cap();
    if (!dup && usedCnt >= capCnt) {
      return window.pay1(id);
    }

    var rawMoqQty = Number(p[6] || 0);
    var moqUnit = normalizeQtyUnit(p[11] || "kg");
    var limitCheck = checkBuyerCategoryLimit(rawMoqQty, moqUnit);
    var safeId = String(id).replace(/'/g, "\\'");
    var moqDisplay = rawMoqQty + " " + moqUnit;
    var limitMsg = limitCheck.exceeded
      ? 'You are in <b>' + esc(limitCheck.currentBuyerRole) + '</b> (Admin allowed limit: <b>' + esc(limitCheck.currentLimitDisplay) + '</b>).<br/><br/>' +
        'You can chat directly for products up to <b>' + esc(limitCheck.currentLimitDisplay) + '</b>. This product requires <b>' + esc(moqDisplay) + '</b>, which belongs to <b>' + esc(limitCheck.suggestedRoleName) + '</b> (' + esc(limitCheck.suggestedMaxText) + ').<br/>' +
        'Click <b>Done</b> if you want to proceed and view seller contact details.'
      : 'You are in <b>' + esc(limitCheck.currentBuyerRole) + '</b>' +
        (limitCheck.currentLimitDisplay ? ' (Admin allowed limit: <b>' + esc(limitCheck.currentLimitDisplay) + '</b>)' : '') +
        '.<br/><br/>' +
        'This product requires <b>' + esc(moqDisplay) + '</b>, which is within your allowed quantity range.<br/>' +
        'Click <b>Done</b> if you want to proceed and view seller contact details.';

    open_(
      '<h3 style="margin:0 0 10px;color:#0B311E">Quantity Range Confirmation</h3>' +
        '<div class=mpc><div class=mpi>' + img(id, p[1]) + '</div><div><b>' + esc(p[1]) + '</b><div class=mt>Seller: ' + esc(SEL[p[3]][0]) + '</div><div class=mt>MOQ ' + esc(moqDisplay) + '</div></div></div>' +
        '<div style="padding:14px;border-radius:14px;background:#F0FDF4;border:1.5px solid #16A34A;color:#14532D;font-size:13.5px;line-height:1.5;margin-top:10px">' +
          limitMsg +
        '</div>' +
        '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;font-weight:600;color:#14532D;cursor:pointer;user-select:none">' +
          '<input type="checkbox" id="pibiKgGateChk" style="width:16px;height:16px;accent-color:#174B35;cursor:pointer" onchange="var b=document.getElementById(\'pibiKgGateDoneBtn\');if(b){b.disabled=!this.checked;b.classList.toggle(\'pibi-done-ready\',this.checked);}" />' +
          '<span>I accept the Terms &amp; conditions and confirm to proceed</span>' +
        '</label>' +
        '<div class=row style="margin-top:14px">' +
          '<button class=btn onclick="close_()">Cancel</button>' +
          '<button id="pibiKgGateDoneBtn" class="btn pr pibi-kg-done-btn" disabled ' + GB + ' onclick="window.__confirmKgGateAndShowContact(\'' + safeId + '\')">Done</button>' +
        '</div>',
      "480px"
    );
  };

  window.openSellerChat = function (id) {
    if (window.__BUYER_PRE_ONBOARD_ONLY__) {
      window.location.assign("/onboarding?role=buyer&step=1");
      return;
    }
    var u = typeof B.getSessionUser === "function" ? B.getSessionUser() : null;
    if (u && !u.buyerPaid) {
      var step = (u.hasBuyerDraft || u.buyerOnboarded) ? 4 : 1;
      window.location.href = "/onboarding?role=buyer&step=" + step;
      return;
    }
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;
    var curChatUid = (u && (u.id || u.userId)) || (S.userProfile && S.userProfile.user && (S.userProfile.user.id || S.userProfile.user.userId)) || "";
    if (curChatUid && String(p[3]) === String(curChatUid)) {
      toast("This is your own product listing.");
      return;
    }
    var hasExistingWithSeller = Boolean(
      (S.enqIdByProduct && S.enqIdByProduct[id]) ||
      sellersUsed().has(p[3]) ||
      (S.pidBySeller && S.pidBySeller[p[3]])
    );
    if (S.isExpired && !hasExistingWithSeller) {
      return window.openMonthlyRenewalModal();
    }
    if (S.enqIdByProduct && S.enqIdByProduct[id]) {
      window.__ENQ_FILTER__ = "All";
      window.__ENQ_Q__ = "";
      window.__ENQ_TARGET_SELLER__ = p[3];
      S.cp = id;
      S.soloNext = id;
      close_();
      go("enquiries");
      setTimeout(function () {
        var inp = $("#ci");
        if (inp) inp.focus({ preventScroll: true });
      }, 60);
      return;
    }
    window.openEnq(id);
  };

  var UNIT_ALIASES = {
    kg: "kg", kgs: "kg", kilogram: "kg", kilograms: "kg",
    g: "gram (g)", gm: "gram (g)", gms: "gram (g)", gram: "gram (g)", grams: "gram (g)", "gram (g)": "gram (g)",
    quintal: "quintal", quintals: "quintal", qtl: "quintal",
    tonne: "tonne", tonnes: "tonne", ton: "tonne", tons: "tonne", mt: "tonne",
    litre: "litre", litres: "litre", liter: "litre", liters: "litre", l: "litre", ltr: "litre", ltrs: "litre",
    ml: "ml", millilitre: "ml", millilitres: "ml", milliliter: "ml", milliliters: "ml",
    gallon: "gallon", gallons: "gallon",
    "bag (10kg)": "bag (10kg)", "bag (25kg)": "bag (25kg)", "bag (50kg)": "bag (50kg)", bag: "bag", bags: "bag",
    sack: "sack", sacks: "sack",
    piece: "piece", pieces: "piece", pc: "piece", pcs: "piece",
    dozen: "dozen", dozens: "dozen", doz: "dozen",
    pack: "pack", packs: "pack", box: "box", boxes: "box", crate: "crate", crates: "crate",
    bunch: "bunch", bunches: "bunch", bundle: "bundle", bundles: "bundle",
    bottle: "bottle", bottles: "bottle", jar: "jar", jars: "jar", pouch: "pouch", pouches: "pouch",
    "tin / can": "tin / can", tin: "tin / can", can: "tin / can", drum: "drum", drums: "drum"
  };

  var normalizeQtyUnit = function (unit) {
    var u = String(unit || "kg").trim().toLowerCase().replace(/\s+/g, " ");
    return UNIT_ALIASES[u] || u || "kg";
  };

  var getBuyerCategoryLimitsMap = function (c) {
    var out = {};
    if (!c) return out;
    var raw = c.quantityLimits || c.quantity_limits;
    if (typeof raw === "string") {
      try { raw = JSON.parse(raw); } catch (e) { raw = {}; }
    }
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (k) {
        if (k === "appliesToAllUnits") return;
        var uk = (k === "max" || k === "default" || k === "all") ? "max" : normalizeQtyUnit(k);
        var num = Number(raw[k]);
        if (uk && !isNaN(num) && num > 0) out[uk] = num;
      });
    }
    var legacyKg = c.maxKg != null ? c.maxKg : c.max_kg;
    if (legacyKg != null && Number(legacyKg) > 0) {
      if (out.kg == null) out.kg = Number(legacyKg);
      if (out.max == null) out.max = Number(legacyKg);
    }
    return out;
  };

  var resolveCategoryLimitForUnit = function (limitsMap, unit) {
    var u = normalizeQtyUnit(unit);
    var unitVal = limitsMap[u] && limitsMap[u] > 0 ? limitsMap[u] : null;
    var unifiedVal =
      unitVal != null
        ? unitVal
        : limitsMap.max && limitsMap.max > 0
          ? limitsMap.max
          : limitsMap.kg && limitsMap.kg > 0
            ? limitsMap.kg
            : null;
    if (!unifiedVal) return null;
    return {
      limitValue: unifiedVal,
      limitUnit: u,
      limitComparable: unifiedVal,
      toComparable: function (q) { return Number(q || 0); },
    };
  };

  var checkBuyerCategoryLimit = function (qtyVal, rawUnit) {
    var u = normalizeQtyUnit(rawUnit || "kg");
    var qNum = Number(qtyVal || 0);
    var prof = (S.userProfile && S.userProfile.profile) || {};
    var currentBuyerRole = String(prof.buyerType || "Individual").trim();
    var currentBuyerCatId = String(prof.buyerCategoryId || "").trim();
    var buyerCats = Array.isArray(window.__BUYER_CATEGORIES__) ? window.__BUYER_CATEGORIES__ : [];
    var matchedCat = buyerCats.find(function (c) {
      if (currentBuyerCatId && String((c && c.id) || "").trim() === currentBuyerCatId) return true;
      return String((c && c.name) || "").trim().toLowerCase() === currentBuyerRole.toLowerCase();
    });
    var displayRoleName = (matchedCat && matchedCat.name) || currentBuyerRole;
    var curLimits = getBuyerCategoryLimitsMap(matchedCat);
    var curMatch = resolveCategoryLimitForUnit(curLimits, u);
    var qComparable = curMatch ? curMatch.toComparable(qNum) : qNum;

    if (!curMatch || !qNum || qComparable <= curMatch.limitComparable) {
      return {
        exceeded: false,
        unit: u,
        requestedValue: qNum,
        currentBuyerRole: displayRoleName,
        currentLimitValue: curMatch ? curMatch.limitValue : null,
        currentLimitUnit: curMatch ? curMatch.limitUnit : u,
        currentLimitDisplay: curMatch ? (curMatch.limitValue + " " + curMatch.limitUnit) : null,
        currentMaxKg: curMatch ? curMatch.limitValue : null,
      };
    }

    var targetCat = buyerCats
      .map(function (c) {
        var r = resolveCategoryLimitForUnit(getBuyerCategoryLimitsMap(c), u);
        return { cat: c, resolved: r, comparableMax: r ? r.limitComparable : null };
      })
      .filter(function (x) { return x.comparableMax === null || x.comparableMax >= qComparable; })
      .sort(function (a, b) {
        if (a.comparableMax === null && b.comparableMax === null) return 0;
        if (a.comparableMax === null) return 1;
        if (b.comparableMax === null) return -1;
        return a.comparableMax - b.comparableMax;
      })[0];

    var suggestedRoleName = (targetCat && targetCat.cat && targetCat.cat.name) || "Industrial Manufacturer";
    var suggestedMaxText =
      targetCat && targetCat.resolved
        ? "up to " + targetCat.resolved.limitValue + " " + u
        : "higher / bulk quantity";

    return {
      exceeded: true,
      unit: u,
      requestedValue: qNum,
      currentBuyerRole: displayRoleName,
      currentLimitValue: curMatch.limitValue,
      currentLimitUnit: u,
      currentLimitDisplay: curMatch.limitValue + " " + u,
      currentMaxKg: curMatch.limitValue,
      qtyComparable: qComparable,
      suggestedRoleName: suggestedRoleName,
      suggestedMaxText: suggestedMaxText,
    };
  };

  var recordQtyAccessEvent = function (p, id, lc, reqVal, rawUnit, source) {
    if (!p || !B || typeof B.recordQuantityAccess !== "function" || !lc || !lc.exceeded) return Promise.resolve(null);
    var u = normalizeQtyUnit(rawUnit || p[11] || "kg");
    return B.recordQuantityAccess({
      productId: id,
      productTitle: p[1],
      fromCategory: lc.currentBuyerRole,
      fromMaxKg: lc.currentLimitValue,
      fromMaxValue: lc.currentLimitValue,
      fromMaxUnit: u,
      toCategory: lc.suggestedRoleName,
      requestedKg: reqVal,
      requestedValue: reqVal,
      requestedUnit: u,
      unit: u,
      quantityDetails: {
        unit: u,
        fromMax: { value: lc.currentLimitValue, unit: u },
        requested: { value: reqVal, unit: u },
      },
      source: source,
    }).catch(function () { return null; });
  };

  window.__confirmKgGateAndOpenEnq = async function (id) {
    window.__KG_GATE_CONFIRMED__ = window.__KG_GATE_CONFIRMED__ || {};
    window.__KG_GATE_CONFIRMED__[id] = true;
    var p = P.find(function (x) { return x[0] == id; });
    if (p && B && typeof B.recordQuantityAccess === "function") {
      var rawMoqQtyGate = Number(p[6] || 0);
      var moqUnitGate = normalizeQtyUnit(p[11] || "kg");
      var lc = checkBuyerCategoryLimit(rawMoqQtyGate, moqUnitGate);
      await recordQtyAccessEvent(p, id, lc, rawMoqQtyGate, moqUnitGate, "CONNECT_CHAT_POPUP");
    }
    close_();
    window.openEnq(id);
  };

  window.openEnq = function (id) {
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;

    var rawMoqQty = Number(p[6] || 0);
    var moqUnit = normalizeQtyUnit(p[11] || "kg");
    var limitCheck = checkBuyerCategoryLimit(rawMoqQty, moqUnit);
    if (limitCheck.exceeded && !(window.__KG_GATE_CONFIRMED__ && window.__KG_GATE_CONFIRMED__[id])) {
      var safeId = String(id).replace(/'/g, "\\'");
      var moqDisplay = rawMoqQty + " " + moqUnit;
      open_(
        '<h3 style="margin:0 0 10px;color:#0B311E">Quantity Range Confirmation</h3>' +
          '<div class=mpc><div class=mpi>' + img(id, p[1]) + '</div><div><b>' + esc(p[1]) + '</b><div class=mt>Seller: ' + esc(SEL[p[3]][0]) + '</div><div class=mt>MOQ ' + esc(moqDisplay) + '</div></div></div>' +
          '<div style="padding:14px;border-radius:14px;background:#F0FDF4;border:1.5px solid #16A34A;color:#14532D;font-size:13.5px;line-height:1.5;margin-top:10px">' +
            'You are in <b>' + esc(limitCheck.currentBuyerRole) + '</b> (Admin allowed limit: <b>' + esc(limitCheck.currentLimitDisplay) + '</b>).<br/><br/>' +
            'You can chat directly for products up to <b>' + esc(limitCheck.currentLimitDisplay) + '</b>. This product requires <b>' + esc(moqDisplay) + '</b>, which belongs to <b>' + esc(limitCheck.suggestedRoleName) + '</b> (' + esc(limitCheck.suggestedMaxText) + ').<br/>' +
            'Click <b>Done</b> if you want to proceed and open chat with this seller.' +
          '</div>' +
          '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;font-weight:600;color:#14532D;cursor:pointer;user-select:none">' +
            '<input type="checkbox" id="pibiKgGateChk" style="width:16px;height:16px;accent-color:#174B35;cursor:pointer" onchange="var b=document.getElementById(\'pibiKgGateDoneBtn\');if(b){b.disabled=!this.checked;b.classList.toggle(\'pibi-done-ready\',this.checked);}" />' +
            '<span>I accept the Terms &amp; conditions and confirm to proceed</span>' +
          '</label>' +
          '<div class=row style="margin-top:14px">' +
            '<button class=btn onclick="close_()">Cancel</button>' +
            '<button id="pibiKgGateDoneBtn" class="btn pr pibi-kg-done-btn" disabled ' + GB + ' onclick="window.__confirmKgGateAndOpenEnq(\'' + safeId + '\')">Done</button>' +
          '</div>',
        "480px"
      );
      return;
    }

    var started = S.ch[id] && S.enq.some(function (e) { return e[0] == id; });
    if (started) {
      S.cp = id;
      S.soloNext = id;
      close_();
      go("enquiries");
      return;
    }

    var dup = sellersUsed().has(p[3]);
    if (S.isExpired && !dup) {
      return window.openMonthlyRenewalModal();
    }
    var u = sellersUsed().size;
    var c = window.cap();
    if (!dup && u >= c) return window.pay1(id);

    window.__MOQ_CONFIRMED_KEY__ = null;

    open_(
      '<h3 style="margin:0 0 12px">Connect &amp; Chat with Seller</h3>' +
        '<div class=mpc><div class=mpi>' + img(id, p[1]) + '</div><div><b>' + esc(p[1]) + '</b><div class=mt>Seller: ' + esc(SEL[p[3]][0]) + ' · ' + esc(SEL[p[3]][2]) + '</div><div class=mt>MOQ ' + p[6] + ' ' + esc(p[11] || "kg") + ' · ' + esc(p[10] || "Price on request") + '</div></div></div>' +
        '<div class=f2><div><label>Quantity needed (' + esc(p[11] || "kg") + ') <span style="color:#DC2626">*</span></label><input id=eq type=number min="1" required placeholder="Enter quantity needed" value="' + (S.pqi == id && S.pq ? S.pq : p[6]) + '"></div>' +
        '<div><label>Delivery location</label><input id=edl value="' + esc(S.loc && S.loc[0] != "All India" ? S.loc[0] + (S.loc[1] ? ", " + S.loc[1] : "") : "") + '" placeholder="City, state"></div></div>' +
        '<label style="margin-top:12px">First message to seller</label><textarea id=em rows=3 placeholder="Hi, I am interested in this product. Please share price, packing, and availability."></textarea>' +
        '<div class=slot><div style="display:flex;justify-content:space-between"><b>Seller slots</b><span>' + (dup ? (c - u) + ' of ' + c + ' left (no change)' : (c - u) + ' → ' + Math.max(0, c - u - 1) + ' of ' + c + ' left') + '</span></div>' +
        '<div class=mtr style="margin:8px 0"><i style="width:' + Math.min(100, ((u + (dup ? 0 : 1)) / Math.max(1, c)) * 100) + '%"></i></div>' +
        '<span class=mt>' + (dup ? 'You already contacted this seller, so this chat is free.' : 'Connecting uses 1 of your ' + c + ' seller slots.') + '</span></div>' +
        '<label style="font-weight:400"><input type=checkbox id=ea checked style="width:auto"> I accept the Terms &amp; conditions</label>' +
        '<div id="enqRoleNoticeBox" style="display:none;margin:10px 0 0;padding:12px;border-radius:12px;background:#F0FDF4;border:1.5px solid #16A34A;color:#14532D;font-size:13px;line-height:1.45"></div>' +
        '<div id="enqErrBox" style="display:none;margin:10px 0 0;padding:10px 12px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:13px;font-weight:600"></div>' +
        '<div class=row><button class=btn onclick="close_()">Cancel</button><button id="enqSubmitBtn" class="btn pr" ' + GB + ' onclick="send(\'' + id + '\')">Start Chat with Seller</button></div>',
      "560px"
    );
  };

  window.send = async function (id) {
    var ea = $("#ea");
    if (!ea || !ea.checked) return toast("Please accept the Terms & conditions");
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;

    var rawQty = $("#eq") ? String($("#eq").value || "").trim() : String(p[6]);
    var qtyNum = parseFloat(rawQty);
    if (!rawQty || isNaN(qtyNum) || qtyNum <= 0) {
      return toast("Please enter quantity needed before starting chat.");
    }
    var qtyUnit = normalizeQtyUnit(p[11] || "kg");
    var qtyVal = rawQty;
    var qy = qtyVal + " " + qtyUnit;
    var dl = ($("#edl") && $("#edl").value.trim()) || "";
    var msg = ($("#em") && $("#em").value.trim()) || "Please share price and packaging options.";

    var limitCheckSend = checkBuyerCategoryLimit(qtyNum, qtyUnit);
    var highQtyMeta = null;
    if (limitCheckSend.exceeded) {
      highQtyMeta = {
        buyerCategory: limitCheckSend.currentBuyerRole,
        buyerCategoryMaxValue: limitCheckSend.currentLimitValue,
        buyerCategoryMaxUnit: limitCheckSend.currentLimitUnit,
        buyerCategoryMaxKg: limitCheckSend.currentMaxKg,
        requestedValue: qtyNum,
        requestedUnit: qtyUnit,
        requestedKg: qtyNum,
        suggestedCategory: limitCheckSend.suggestedRoleName,
        highQuantityConfirmed: true,
      };
      var confirmKey = id + ":" + qtyNum + ":" + qtyUnit;
      if (window.__MOQ_CONFIRMED_KEY__ !== confirmKey && !(window.__KG_GATE_CONFIRMED__ && window.__KG_GATE_CONFIRMED__[id] && Number(p[6] || 0) >= qtyNum)) {
        window.__MOQ_CONFIRMED_KEY__ = confirmKey;
        var noticeBox = $("#enqRoleNoticeBox");
        var submitBtn = $("#enqSubmitBtn");
        if (noticeBox) {
          noticeBox.innerHTML =
            "<b>Quantity Range Confirmation</b><br/>" +
            "You are in <b>" + esc(limitCheckSend.currentBuyerRole) + "</b> (Admin limit: <b>" + esc(limitCheckSend.currentLimitDisplay) + "</b>). " +
            "Since you entered <b>" + esc(qy) + "</b>, this falls under <b>" + esc(limitCheckSend.suggestedRoleName) + "</b> (" + esc(limitCheckSend.suggestedMaxText) + "). " +
            "Click <b>Done &amp; Start Chat</b> to continue and open chat with the seller.";
          noticeBox.style.display = "block";
        }
        if (submitBtn) {
          submitBtn.textContent = "Done & Start Chat";
        }
        return;
      }
    }

    var errBox = $("#enqErrBox");
    if (errBox) {
      errBox.style.display = "none";
      errBox.textContent = "";
    }
    toast("Sending enquiry...");
    if (highQtyMeta) {
      await recordQtyAccessEvent(p, id, limitCheckSend, qtyNum, qtyUnit, "CONNECT_CHAT_MODAL");
    }
    var res = await B.submitEnquiry({
      productId: id,
      productTitle: p[1],
      productCategory: CAT[p[2]] || "Agricultural Products",
      sellerId: p[3],
      sellerName: SEL[p[3]] ? SEL[p[3]][0] : "Verified Seller",
      requestedQuantity: qy,
      unit: qtyUnit || "kg",
      deliveryLocation: dl,
      message: msg,
      ...(highQtyMeta ? { metadata: highQtyMeta } : {}),
    });

    if (!res || !res.success) {
      if (res && res.raw && res.raw.code === "BUYER_PLAN_EXPIRED") {
        close_();
        return window.openMonthlyRenewalModal();
      }
      if (res && res.raw && res.raw.code === "SELLER_SLOTS_EXHAUSTED") {
        close_();
        return window.pay1(id);
      }
      var errMsg = (res && res.error) || "Failed to send enquiry.";
      if (errBox) {
        errBox.textContent = errMsg;
        errBox.style.display = "block";
      }
      return toast(errMsg);
    }

    close_();
    S.pq = 0;
    await window.__BUYER_HYDRATE__();
    var targetPid = (res.data && res.data.productId) || id;
    window.__ENQ_FILTER__ = "All";
    window.__ENQ_Q__ = "";
    window.__ENQ_TARGET_SELLER__ = "";
    S.cp = targetPid;
    S.soloNext = targetPid;
    go("enquiries");
    var pendingUpgrade = res.moqUpgradePending || (res.raw && res.raw.moqUpgradePending);
    if (pendingUpgrade) {
      var upUnit = pendingUpgrade.unit || qtyUnit || "kg";
      toast("Enquiry sent! Check Notifications (🔔) and click Done to unlock >" + pendingUpgrade.currentMaxKg + " " + upUnit + " products.");
    } else {
      toast("Enquiry sent to " + (SEL[p[3]] ? SEL[p[3]][0] : "Seller"));
    }
  };

  window.snd = async function (t) {
    var inp = $("#ci");
    var text = (t || (inp && inp.value) || "").trim();
    if (!text) return;
    var pid = S.cp;
    var enquiryId = S.enqIdByProduct && S.enqIdByProduct[pid];
    if (!enquiryId) {
      return toast("Please send an enquiry first.");
    }
    var pChat = P.find(function (x) { return x[0] == pid; });
    if (pChat) {
      var chatQty = Number(pChat[6] || 0);
      var chatUnit = normalizeQtyUnit(pChat[11] || "kg");
      var chatLc = checkBuyerCategoryLimit(chatQty, chatUnit);
      if (chatLc && chatLc.exceeded) {
        window.__CHAT_BQA_LOGGED__ = window.__CHAT_BQA_LOGGED__ || {};
        if (!window.__CHAT_BQA_LOGGED__[pid]) {
          window.__CHAT_BQA_LOGGED__[pid] = true;
          recordQtyAccessEvent(pChat, pid, chatLc, chatQty, chatUnit, "ENQUIRY_CHAT");
        }
      }
    }

    if (inp && !t) inp.value = "";
    S.ch[pid] = S.ch[pid] || [];
    S.ch[pid].push({ f: "b", t: text, m: "Sending..." });
    render();

    var res = await B.sendChatMessage(enquiryId, text);
    if (!res || !res.success) {
      toast((res && res.error) || "Failed to send message.");
      return;
    }

    // Refresh only enquiries in-place so the buyer stays inside the active chat thread
    // (never resets S.page back to initialPage/home and avoids reloading 9 unrelated APIs)
    S.cp = pid;
    if (B && typeof B.refreshEnquiries === "function") {
      try {
        var refreshed = await B.refreshEnquiries();
        if (refreshed && refreshed.success && Array.isArray(refreshed.data)) {
          window.__BUYER_APPLY_ENQUIRIES__(refreshed.data);
          S.cp = pid;
          return;
        }
      } catch (err) {}
    }
    render();
  };

  window.pay1 = function (id) {
    if (S.isExpired) {
      return window.openMonthlyRenewalModal();
    }
    var p = P.find(function (x) { return x[0] == id; });
    var sellerLabel = p && SEL[p[3]] ? SEL[p[3]][0] : "this seller";
    var totalLimit = window.cap();
    var topupPrice = (S.planPrices && S.planPrices.buyerTopup10) ? Number(S.planPrices.buyerTopup10) : 10;
    var topupSlots = (S.planPrices && S.planPrices.buyerTopupSlots) ? Number(S.planPrices.buyerTopupSlots) : 10;
    open_(
      '<div class=pw><div class=pwi>!</div><h3>Seller limit reached</h3>' +
        '<p class=mt>You\'ve used all ' + totalLimit + ' seller enquiries in your plan. Add <b>' + topupSlots + ' more sellers for just ₹' + topupPrice + '</b> to send this request to ' + esc(sellerLabel) + '.</p>' +
        '<div class=row><button class=btn onclick="close_()">Not now</button><button class="btn pr" ' + GB + ' onclick="pay3(\'' + (id || "") + '\')">Pay ₹' + topupPrice + ' &amp; continue</button></div></div>',
      "440px"
    );
  };

  window.pay2 = function (id) {
    var topupPrice = (S.planPrices && S.planPrices.buyerTopup10) ? Number(S.planPrices.buyerTopup10) : 10;
    var topupSlots = (S.planPrices && S.planPrices.buyerTopupSlots) ? Number(S.planPrices.buyerTopupSlots) : 10;
    open_(
      '<h3 style="margin:0 0 4px">Add ' + topupSlots + ' more sellers</h3>' +
        '<p class=mt>One-time Razorpay pack for ' + topupSlots + ' additional unique sellers</p>' +
        '<div class=card style="background:var(--bg);display:flex;justify-content:space-between;align-items:center"><span>Additional ' + topupSlots + ' Seller Slots</span><b>₹' + topupPrice + '</b></div>' +
        '<p class=mt>Slots are credited immediately to your Buyer account after Razorpay verification.</p>' +
        '<div class=row><button class=btn onclick="close_()">Cancel</button><button class="btn pr" ' + GB + ' onclick="pay3(\'' + (id || "") + '\')">Pay ₹' + topupPrice + ' via Razorpay</button></div>',
      "440px"
    );
  };

  window.pay3 = function (id) {
    var topupSlots = (S.planPrices && S.planPrices.buyerTopupSlots) ? Number(S.planPrices.buyerTopupSlots) : 10;
    open_('<div class=pw><div class=sp></div><b>Connecting to Razorpay…</b><p class=mt>Complete payment in the Razorpay window</p></div>', "440px");
    var buyerUser = S.userProfile ? S.userProfile.user : null;
    B.upgradeSellerSlots({
      buyerUser: buyerUser,
      onSuccess: async function (info) {
        if (info && info.accessState) {
          S.slotsLimit = Number(info.accessState.sellerSlotsLimit || (Number(S.slotsLimit || 10) + topupSlots));
          if (Array.isArray(info.accessState.unlockedSellerIds)) {
            S.unlockedSellers = info.accessState.unlockedSellerIds;
          }
        } else {
          S.slotsLimit = Number(S.slotsLimit || 10) + topupSlots;
        }
        S.pk = Math.max(0, Math.floor((S.slotsLimit - 10) / Math.max(1, topupSlots)));
        await window.__BUYER_HYDRATE__();
        render();
        open_(
          '<div class=pw><div class=ok>✓</div><h3>Payment successful</h3><p class=mt>' + topupSlots + ' more seller slots added (Total: ' + window.cap() + ' sellers) · Ref ' + esc((info && info.transactionId) || "") + '</p>' +
            '<div class=row><button class=btn onclick="close_()">Close</button>' +
            (id ? '<button class="btn pr" ' + GB + ' onclick="close_();openEnq(\'' + id + '\')">Continue to enquiry</button>' : '') +
            '</div></div>',
          "440px"
        );
      },
      onError: function (errMsg) {
        close_();
        if (errMsg) toast(errMsg);
      },
    });
  };

  window.dlBuyerReceipt = function (idx) {
    var item = S.py && S.py[idx];
    if (!item) return;
    var buildPdf =
      window.__BUYER_BACKEND__ && window.__BUYER_BACKEND__.buildReceiptPdfBlob;
    if (typeof buildPdf !== "function") return;

    var buyerEmail = (S.u && S.u.email) || "";
    var buyerName = (S.u && S.u.name) || "Buyer";
    var buyerAccount = buyerEmail ? buyerName + " (" + buyerEmail + ")" : buyerName;
    var amtClean = String(item.a !== undefined && item.a !== null ? item.a : "0").replace(/₹/g, "Rs. ");
    var amountFormatted = amtClean.indexOf("Rs") === 0 ? amtClean : "Rs. " + amtClean;

    var blob = buildPdf({
      title: "ULAVAN SANTHAI - PAYMENT RECEIPT",
      subtitle: "Verified Buyer Subscription & Billing Invoice",
      rows: [
        ["Receipt / Record ID", item.id || item.i || "-"],
        ["Transaction ID", item.i || item.transactionId || "-"],
        ["Payment Date", item.d || "-"],
        ["Plan / Details", item.t || "Buyer Annual Plan"],
        ["Payment Method", item.m || item.paymentType || "Razorpay"],
        ["Amount Paid", amountFormatted],
        ["Payment Status", item.st || "Success"],
        ["Buyer Account", buyerAccount],
      ],
      footerNote: "Generated by Ulavan Santhai Buyer Portal · Valid electronic payment receipt.",
    });

    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    var safeTxn = String(item.i || item.id || "receipt").replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = "Ulavan_Buyer_Receipt_" + safeTxn + ".pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  };

  window.saveBuyerProfileForm = async function () {
    var payload = {
      businessName: ($("#bp_bname") && $("#bp_bname").value.trim()) || "",
      buyerType: ($("#bp_type") && $("#bp_type").value) || "Individual",
      state: ($("#bp_state") && $("#bp_state").value.trim()) || "",
      district: ($("#bp_dist") && $("#bp_dist").value.trim()) || "Tamil Nadu",
      pinCode: ($("#bp_pin") && $("#bp_pin").value.trim()) || "",
      gstin: ($("#bp_gst") && $("#bp_gst").value.trim()) || "",
    };
    if (payload.gstin) payload.isGst = true;
    var res = await B.updateProfile(payload);
    if (res && res.success) {
      await window.__BUYER_HYDRATE__();
      toast("Profile saved to database");
    } else {
      toast((res && res.error) || "Failed to save profile");
    }
  };

  var origNav = window.nav;
  window.nav = function () {
    if (typeof origNav === "function") origNav();
    var sbMob = document.querySelector("#hd .sb");
    var mobSearchBtnEl = document.getElementById("pibiMobSearchBtn");
    if (sbMob && sbMob.classList.contains("mob-search-open") && S.page !== "discover") {
      sbMob.classList.remove("mob-search-open");
      if (mobSearchBtnEl) mobSearchBtnEl.classList.remove("on");
    }
    var logoImg = document.querySelector("#hd .lgi");
    if (logoImg && logoImg.getAttribute("src") !== "/images/ulavan-mart-animated.gif") {
      logoImg.setAttribute("src", "/images/ulavan-mart-animated.gif");
    }
    var u = sellersUsed().size;
    var c = window.cap();
    var buyerDisplayName =
      (S.userProfile &&
        ((S.userProfile.profile && S.userProfile.profile.businessName) ||
          (S.userProfile.user && S.userProfile.user.name))) ||
      "Buyer Account";

    var am = $("#am");
    if (am) {
      am.innerHTML =
        '<div style="cursor:default"><b>' + esc(buyerDisplayName) + '</b><br><span class=mt>' + u + ' of ' + c + ' sellers used</span></div><hr>' +
        '<div onclick="$(\'#am\').classList.remove(\'on\');go(\'profile\')">Profile &amp; settings</div>' +
        '<div onclick="$(\'#am\').classList.remove(\'on\');go(\'access\')">Plan &amp; payments</div>' +
        '<div onclick="$(\'#am\').classList.remove(\'on\');go(\'terms\')">Terms &amp; conditions</div>' +
        '<div onclick="$(\'#am\').classList.remove(\'on\');go(\'help\')">Help &amp; FAQs</div><hr>' +
        '<div onclick="$(\'#am\').classList.remove(\'on\');window.__BUYER_BACKEND__.logout()" style="color:#CC0C39">Log out</div>';
    }

    var acmBtn = document.querySelector("#hd .hr .lm.acm");
    if (acmBtn) {
      var nameParts = String(buyerDisplayName || "BA").trim().split(/\s+/).filter(Boolean);
      var mobInitials = nameParts.length >= 2
        ? (nameParts[0][0] + nameParts[1][0]).toUpperCase()
        : String(buyerDisplayName || "BA").slice(0, 2).toUpperCase();
      var mobPill = acmBtn.querySelector(".m-acc-pill");
      if (!mobPill) {
        mobPill = document.createElement("span");
        mobPill.className = "m-acc-pill";
        acmBtn.appendChild(mobPill);
      }
      mobPill.innerHTML =
        '<span class="m-acc-av">' + esc(mobInitials) + '</span>' +
        '<svg class="m-acc-chev" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
          '<path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>';
    }
    var parsedSessionUser = typeof B.getSessionUser === "function" ? B.getSessionUser() : null;
    var bsl = $("#bsl");
    var isSellerRegFromSession = Boolean(
      parsedSessionUser &&
        (parsedSessionUser.sellerPaid ||
          parsedSessionUser.sellerOnboarded ||
          parsedSessionUser.sellerApproved)
    );
    var sellerBtnLabel = isSellerRegFromSession ? "Seller Marketplace" : "Become a Seller";
    if (bsl) {
      bsl.textContent = sellerBtnLabel;
      bsl.onclick = function () {
        B.openSellerPortal();
      };
    }

    var hdEl = document.getElementById("hd");
    var isPreOnboardBuyer = Boolean(parsedSessionUser && !parsedSessionUser.buyerPaid);

    if (hdEl) {
      hdEl.classList.toggle("pre-onboard-hd", isPreOnboardBuyer);
      hdEl.classList.toggle("pibi-show-mob-loc", S.page === "home" || S.page === "discover");
      var h1El = hdEl.querySelector(".h1");
      var existingTagline = document.getElementById("pibiPreOnboardTagline");
      var existingPreActions = document.getElementById("pibiPreOnboardActions");
      if (isPreOnboardBuyer && h1El) {
        if (!existingTagline && logoImg) {
          var taglineEl = document.createElement("span");
          taglineEl.id = "pibiPreOnboardTagline";
          taglineEl.className = "pibi-pre-tagline";
          taglineEl.textContent = "India's Trusted Agricultural Marketplace";
          logoImg.after(taglineEl);
        }
        if (!existingPreActions) {
          var actionsWrap = document.createElement("div");
          actionsWrap.id = "pibiPreOnboardActions";
          actionsWrap.className = "pibi-pre-onboard-actions";

          var becomeSellerBtn = document.createElement("button");
          becomeSellerBtn.type = "button";
          becomeSellerBtn.className = "pibi-pre-become-seller";
          becomeSellerBtn.textContent = sellerBtnLabel;
          becomeSellerBtn.onclick = function () {
            if (window.__BUYER_BACKEND__ && typeof window.__BUYER_BACKEND__.openSellerPortal === "function") {
              window.__BUYER_BACKEND__.openSellerPortal();
            } else {
              window.location.href = "/seller/home";
            }
          };

          var getStartedBtn = document.createElement("button");
          getStartedBtn.type = "button";
          getStartedBtn.className = "pibi-pre-get-started";
          getStartedBtn.textContent = "Get Started";
          getStartedBtn.onclick = function () {
            window.location.href = "/onboarding?role=buyer&step=1";
          };

          var logoutBtn = document.createElement("button");
          logoutBtn.type = "button";
          logoutBtn.className = "pibi-pre-logout";
          logoutBtn.innerHTML =
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg><span>Logout</span>';
          logoutBtn.onclick = function () {
            if (window.__BUYER_BACKEND__ && typeof window.__BUYER_BACKEND__.logout === "function") {
              window.__BUYER_BACKEND__.logout();
            } else {
              window.location.href = "/login";
            }
          };

          actionsWrap.appendChild(becomeSellerBtn);
          actionsWrap.appendChild(getStartedBtn);
          actionsWrap.appendChild(logoutBtn);

          var hrTarget = h1El.querySelector(".hr");
          if (hrTarget) h1El.insertBefore(actionsWrap, hrTarget);
          else h1El.appendChild(actionsWrap);
        }
      } else {
        if (existingTagline) existingTagline.remove();
        if (existingPreActions) existingPreActions.remove();
      }
    }

    if (typeof B.getSellerRegistrationStatus === "function") {
      B.getSellerRegistrationStatus()
        .then(function (isRegistered) {
          var nextLabel = isRegistered ? "Seller Marketplace" : "Become a Seller";
          var bslEl = document.getElementById("bsl");
          if (bslEl) bslEl.textContent = nextLabel;
          var preBtn = document.querySelector(".pibi-pre-become-seller");
          if (preBtn) preBtn.textContent = nextLabel;
        })
        .catch(function () {});
    }

    var hrEl = document.querySelector("#hd .hr");
    if (hrEl && !document.getElementById("pibiMobSearchBtn")) {
      var mobSearchBtn = document.createElement("button");
      mobSearchBtn.type = "button";
      mobSearchBtn.id = "pibiMobSearchBtn";
      mobSearchBtn.className = "lm ic pibi-mob-search-btn";
      mobSearchBtn.setAttribute("aria-label", "Search products");
      mobSearchBtn.innerHTML =
        '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
      mobSearchBtn.onclick = function () {
        var sbEl = document.querySelector("#hd .sb");
        if (!sbEl) return;
        var willOpen = !sbEl.classList.contains("mob-search-open");
        sbEl.classList.toggle("mob-search-open", willOpen);
        mobSearchBtn.classList.toggle("on", willOpen);
        if (willOpen) {
          var qInput = document.getElementById("q");
          if (qInput) {
            setTimeout(function () { qInput.focus(); }, 30);
          }
        }
      };
      var accWrap = hrEl.querySelector(".acc");
      if (accWrap) {
        hrEl.insertBefore(mobSearchBtn, accWrap);
      } else {
        hrEl.appendChild(mobSearchBtn);
      }
    }
  };

  var origPlan = window.plan;
  window.plan = function () {
    S.pk = Math.max(0, Math.floor((window.cap() - 10) / 10));
    if (typeof origPlan === "function") origPlan();
    var expText = S.planExpiresAt ? "Expires on " + fmtDate(S.planExpiresAt) + " (" + S.daysRemaining + " days left)" : "Active · 365 days";
    var cardStat = document.querySelector("#v .stats .card");
    if (cardStat) {
      var stTag = cardStat.querySelector(".tag");
      if (stTag) stTag.textContent = S.daysRemaining > 0 ? "Active" : "Expired";
    }
    var paidTotal = (S.py || []).reduce(function (sum, x) {
      return x.st === "Success" ? sum + Number(x.a || 0) : sum;
    }, 0);
    document.querySelectorAll("#v .stats .card").forEach(function (c) {
      if (c.textContent && c.textContent.indexOf("Total paid") !== -1) {
        var bEl = c.querySelector("b");
        if (bEl) bEl.textContent = "\u20B9" + paidTotal;
      }
    });
    var rows = document.querySelectorAll("#v table tr");
    for (var i = 1; i < rows.length; i++) {
      var payItem = S.py && S.py[i - 1];
      var tagEl = rows[i].querySelector(".tag");
      if (tagEl && payItem) {
        var stLabel = payItem.st || "Pending";
        tagEl.textContent = stLabel;
        if (stLabel === "Success") {
          tagEl.className = "tag gn";
          tagEl.removeAttribute("style");
        } else if (stLabel === "Failed") {
          tagEl.className = "tag";
          tagEl.setAttribute("style", "background:#fef2f2;color:#b91c1c;border-color:#fecaca;");
        } else {
          tagEl.className = "tag";
          tagEl.setAttribute("style", "background:#fffbeb;color:#b45309;border-color:#fde68a;");
        }
      }
      var btn = rows[i].querySelector("button");
      if (btn) {
        if (payItem && payItem.st !== "Success") {
          btn.style.display = "none";
        } else {
          (function (idx) {
            btn.onclick = function () { window.dlBuyerReceipt(idx); };
          })(i - 1);
        }
      }
    }
    var subEl = document.querySelector("#v .sub");
    if (subEl) subEl.textContent = "Your seller enquiry allowance · " + expText;
  };

  var origProd = window.prod;
  window.prod = function () {
    if (!S._hydrated) {
      $("#v").innerHTML = '<div class=card style="padding:32px;text-align:center">Loading product details...</div>';
      return;
    }
    if (typeof origProd === "function") origProd();

    var pid = S.pid;
    var p = P.find(function (x) { return x[0] == pid; });
    if (!p) return;

    // Remove duplicate mobile 'Send enquiry' row inside product details card
    var dupMobileEnqRow = document.querySelector("#v .azc .m-enq-row");
    if (dupMobileEnqRow) dupMobileEnqRow.remove();

    var cta = document.querySelector("#v .azbx .btn.pr.cta");
    if (cta && !cta.disabled) {
      var connected = Boolean(S.enqIdByProduct && S.enqIdByProduct[pid]);
      var chatSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="13" y2="13"/></svg>';
      cta.innerHTML = chatSvg + '<span>' + (connected ? "Open Seller Chat" : "Seller · Connect & Chat") + '</span>';
      cta.setAttribute("onclick", "window.openSellerChat('" + pid + "')");

      if (!cta.parentElement.classList.contains("pibi-cta-row")) {
        var ctaRow = document.createElement("div");
        ctaRow.className = "pibi-cta-row";
        cta.parentNode.insertBefore(ctaRow, cta);
        ctaRow.appendChild(cta);

        var contactBtn = document.createElement("button");
        contactBtn.type = "button";
        contactBtn.className = "btn pibi-contact-seller-btn";
        contactBtn.innerHTML =
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span>Contact Seller</span>';
        contactBtn.onclick = function () {
          window.openContactSeller(pid);
        };
        ctaRow.appendChild(contactBtn);
      }
    }

    var azc = document.querySelector("#v .azc");
    if (azc) {
      azc.style.position = "relative";
      var oldBadge = azc.querySelector(".pibi-avail-corner-badge");
      if (oldBadge) oldBadge.remove();

      var availRaw = String(p[7] || "Available").trim();
      var availLow = availRaw.toLowerCase();
      var badgeBg = "#DCFCE7";
      var badgeColor = "#15803D";
      var badgeBorder = "#4ADE80";
      var dotColor = "#16A34A";
      var badgeShadow = "0 2px 8px rgba(22, 163, 74, 0.15)";
      if (availLow.indexOf("out") >= 0 || availLow.indexOf("unavail") >= 0) {
        badgeBg = "#FEE2E2";
        badgeColor = "#B91C1C";
        badgeBorder = "#FCA5A5";
        dotColor = "#DC2626";
        badgeShadow = "0 2px 8px rgba(220, 38, 38, 0.15)";
      } else if (availLow.indexOf("limit") >= 0 || availLow.indexOf("low") >= 0) {
        badgeBg = "#FEF3C7";
        badgeColor = "#B45309";
        badgeBorder = "#FCD34D";
        dotColor = "#D97706";
        badgeShadow = "0 2px 8px rgba(217, 119, 6, 0.15)";
      }

      var titleEl = azc.querySelector("h1, h2");
      if (titleEl) {
        titleEl.style.paddingRight = "130px";
      }

      var availBadge = document.createElement("span");
      availBadge.className = "pibi-avail-corner-badge";
      availBadge.style.cssText =
        "position:absolute;top:18px;right:18px;z-index:2;display:inline-flex;align-items:center;gap:6px;" +
        "padding:5px 13px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:0.01em;" +
        "background:" + badgeBg + ";color:" + badgeColor + ";border:1.5px solid " + badgeBorder + ";box-shadow:" + badgeShadow + ";";
      availBadge.innerHTML =
        '<span style="width:7px;height:7px;border-radius:999px;background:' + dotColor + ';display:inline-block;flex:none"></span>' +
        '<span>' + esc(availRaw) + '</span>';
      azc.appendChild(availBadge);
      var azkTable = azc.querySelector("table.azk");
      if (azkTable) {
        var det = (window.__PROD_DETAILS__ && window.__PROD_DETAILS__[pid]) || {};
        var origObj = (det.originLocation && typeof det.originLocation === "object") ? det.originLocation : {};
        var procObj = (det.processing && typeof det.processing === "object") ? det.processing : {};
        var specsList = Array.isArray(det.specifications) ? det.specifications : [];
        var certsList = Array.isArray(det.certifications) ? det.certifications : [];
        var dynFields = (det.dynamicFields && typeof det.dynamicFields === "object") ? det.dynamicFields : {};
        var prodMeta = X[pid] || [];

        var detailRows = [];
        var pushRow = function (label, valueHtml) {
          if (!label || !valueHtml) return;
          detailRows.push(
            '<tr><td style="vertical-align:top">' + esc(label) + '</td><td style="vertical-align:top;white-space:pre-line">' + valueHtml + '</td></tr>'
          );
        };

        if (CAT[p[2]]) pushRow("Category", esc(CAT[p[2]]));
        if (det.subcategory && det.subcategory !== CAT[p[2]] && det.subcategory !== p[8]) {
          pushRow("Subcategory", esc(det.subcategory));
        }
        if (p[8]) pushRow("Product type", esc(p[8]));
        if (prodMeta[0] && prodMeta[0] !== "Standard" && prodMeta[0] !== "Not graded") {
          pushRow("Quality grade", esc(prodMeta[0]));
        }
        if (p[5] === "Organic") pushRow("Organic", "Yes");

        // 1. origin_location details (beyond top Origin card)
        var prodLoc = String(origObj.productionLocation || "").trim();
        var sellerLoc = String(origObj.sellerLocation || "").trim();
        if (prodLoc) {
          pushRow("Production location", esc(prodLoc));
        } else if (sellerLoc && sellerLoc !== String(p[4] || "").trim()) {
          pushRow("Seller location", esc(sellerLoc));
        }

        // 2. processing / packagingDetails
        var pkgText = String(procObj.packagingDetails || "").trim();
        if (pkgText) {
          pushRow("Packaging & processing", esc(pkgText));
        }
        Object.keys(procObj).forEach(function (k) {
          if (k === "packagingDetails") return;
          var val = String(procObj[k] || "").trim();
          if (!val) return;
          var niceLabel = k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").trim();
          niceLabel = niceLabel.charAt(0).toUpperCase() + niceLabel.slice(1);
          pushRow(niceLabel, esc(val));
        });

        // 3. specifications array
        var seenSpecIdx = 0;
        specsList.forEach(function (sp) {
          if (!sp) return;
          var sVal = typeof sp === "string" ? sp : String(sp.value || sp.details || "").trim();
          if (!sVal) return;
          var rawName = typeof sp === "object" ? String(sp.name || sp.label || "").trim() : "";
          var sLabel = !rawName || /^specifications?$/i.test(rawName)
            ? (seenSpecIdx === 0 ? "Specifications" : "Specification " + (seenSpecIdx + 1))
            : rawName;
          seenSpecIdx += 1;
          pushRow(sLabel, esc(sVal));
        });

        // Additional custom dynamic_fields not already rendered
        Object.keys(dynFields).forEach(function (dk) {
          if (dk === "qualityGrade") return;
          var dv = dynFields[dk];
          if (dv === null || dv === undefined || dv === "") return;
          var dvStr = Array.isArray(dv) ? dv.join(", ") : String(dv).trim();
          if (!dvStr) return;
          var dLabel = dk.replace(/([A-Z])/g, " $1").replace(/_/g, " ").trim();
          dLabel = dLabel.charAt(0).toUpperCase() + dLabel.slice(1);
          pushRow(dLabel, esc(dvStr));
        });

        // Extra certification metadata (authority / number / validity) without document preview link
        var firstCert = certsList[0];
        if (firstCert && typeof firstCert === "object") {
          var certBits = [];
          if (firstCert.certificationNumber) certBits.push("No: " + String(firstCert.certificationNumber).trim());
          if (firstCert.issuingAuthority) certBits.push("Issuer: " + String(firstCert.issuingAuthority).trim());
          if (firstCert.validFrom || firstCert.validUntil) {
            certBits.push("Valid: " + [firstCert.validFrom, firstCert.validUntil].filter(Boolean).join(" to "));
          }
          var certText = esc(certBits.join(" · "));
          if (certText) {
            pushRow("Certificate info", certText);
          }
        }

        if (detailRows.length > 0) {
          azkTable.innerHTML = detailRows.join("");
        }
      }

      var storeLink = azc.querySelector("a");
      if (storeLink && !azc.querySelector(".seller-connect-pill")) {
        var sellerBtn = document.createElement("button");
        sellerBtn.type = "button";
        sellerBtn.className = "btn seller-connect-pill";
        sellerBtn.style.cssText = "margin-left:8px;padding:4px 12px;font-size:12px;border-radius:999px;background:#ECF9C4;border:1px solid #C5E37A;color:#0B3C26;font-weight:700;cursor:pointer;";
        sellerBtn.textContent = "Seller: " + (SEL[p[3]] ? SEL[p[3]][0] : "Chat");
        sellerBtn.onclick = function () { window.openSellerChat(pid); };
        storeLink.after(sellerBtn);
      }
    }

    window.__renderLiveReviews(pid);
  };

  window.__REVIEW_STAR__ = 5;
  window.__RV_WRITE_OPEN__ = false;
  window.__RV_ALL_OPEN__ = false;
  window.__RV_SORT__ = "latest";
  window.__RV_DRAFT__ = "";
  window.__RV_STEP__ = 1;
  window.__RV_IMAGES__ = [];
  window.__RV_UPLOADING__ = false;
  window.__RV_DATA__ = window.__RV_DATA__ || {};
  window.__RV_LAST_PID__ = null;

  var getHelpfulMap = function () {
    return memHelpfulMap;
  };

  var saveHelpfulMap = function (map) {
    memHelpfulMap = map || {};
  };

  var getUploadedImagesCache = function () {
    return memRvImagesMap;
  };

  var cacheUploadedImages = function (pid, rating, comment, urls) {
    if (!Array.isArray(urls) || urls.length === 0) return;
    var map = getUploadedImagesCache();
    var sig = String(pid) + "::" + String(rating) + "::" + String(comment || "").trim().toLowerCase().slice(0, 80);
    map[sig] = urls.slice(0, 4);
    memRvImagesMap = map;
  };

  var getCachedImagesForReview = function (pid, r) {
    var map = getUploadedImagesCache();
    var sig = String(pid) + "::" + String(Math.round(Number(r.rating || 5))) + "::" + String(r.comment || "").trim().toLowerCase().slice(0, 80);
    return Array.isArray(map[sig]) ? map[sig] : [];
  };

  var FRONTEND_PREVIEW_UNLOCK_REVIEWS = false;

  var canWriteReview = function (pid, data) {
    if (FRONTEND_PREVIEW_UNLOCK_REVIEWS) return true;
    if (S.reviewAccessByProduct && S.reviewAccessByProduct[pid]) return true;
    if (S.enqIdByProduct && S.enqIdByProduct[pid]) return true;
    var prodObj = P.find(function (x) { return String(x && x[0]) === String(pid); });
    if (prodObj && prodObj[3]) {
      if (S.pidBySeller && S.pidBySeller[prodObj[3]]) return true;
      var sameSellerEnq = (S.enq || []).some(function (e) {
        var ep = P.find(function (x) { return String(x && x[0]) === String(e && e[0]); });
        return ep && String(ep[3] || "") === String(prodObj[3]);
      });
      if (sameSellerEnq) return true;
    }
    var d = data || (window.__RV_DATA__ && window.__RV_DATA__[pid]);
    if (d && (d.canReview === true || d.reviewAllowed === true || d.reviewAccessGranted === true)) return true;
    return false;
  };

  var refreshReviewUI = function (pid) {
    if (document.getElementById("rv")) {
      window.__paintReviewsUI(pid, window.__RV_DATA__[pid] || { averageRating: 0, totalCount: 0, reviews: [] });
    }
    if (S.page === "enquiries") {
      render();
    }
  };

  window.__toggleChatReview = function (pid, forceOpen) {
    var box = document.getElementById("rv_comment");
    if (box) window.__RV_DRAFT__ = box.value;
    var next = typeof forceOpen === "boolean" ? forceOpen : !window.__CHAT_REVIEW_OPEN__;
    if (next && !canWriteReview(pid)) {
      return toast("Rate & Review opens once the seller marks your product as delivered in this chat.");
    }
    window.__CHAT_REVIEW_OPEN__ = next;
    if (next && !window.__RV_STEP__) window.__RV_STEP__ = 1;
    render();
  };

  window.__setReviewStar = function (pid, n) {
    window.__REVIEW_STAR__ = n;
    refreshReviewUI(pid);
  };

  window.__setReviewStep = function (pid, step) {
    var box = document.getElementById("rv_comment");
    if (box) window.__RV_DRAFT__ = box.value;
    var s = Math.max(1, Math.min(3, Number(step || 1)));
    window.__RV_STEP__ = s;
    refreshReviewUI(pid);
    if (s === 3) {
      setTimeout(function () {
        var ta = document.getElementById("rv_comment");
        if (ta) ta.focus();
      }, 40);
    }
  };

  window.__handleReviewFiles = async function (pid, fileList) {
    if (!fileList || !fileList.length) return;
    if (!canWriteReview(pid)) {
      return toast("Review access will open once the seller confirms you received the product.");
    }
    var existing = Array.isArray(window.__RV_IMAGES__) ? window.__RV_IMAGES__.slice() : [];
    var remaining = Math.max(0, 4 - existing.length);
    if (remaining <= 0) {
      return toast("You can upload up to 4 photos per review.");
    }
    var files = Array.prototype.slice.call(fileList, 0, remaining);
    window.__RV_UPLOADING__ = true;
    refreshReviewUI(pid);

    for (var i = 0; i < files.length; i++) {
      var upRes = await B.uploadReviewImage(files[i]).catch(function () { return null; });
      if (upRes && upRes.success && upRes.url) {
        existing.push(upRes.url);
      } else {
        toast((upRes && upRes.error) || "Could not upload image.");
      }
    }

    window.__RV_IMAGES__ = existing.slice(0, 4);
    window.__RV_UPLOADING__ = false;
    refreshReviewUI(pid);
  };

  window.__removeReviewImage = function (pid, idx) {
    var imgs = Array.isArray(window.__RV_IMAGES__) ? window.__RV_IMAGES__.slice() : [];
    imgs.splice(idx, 1);
    window.__RV_IMAGES__ = imgs;
    refreshReviewUI(pid);
  };

  window.__stopReviewCamera = function () {
    try {
      if (window.__RV_CAM_STREAM__) {
        window.__RV_CAM_STREAM__.getTracks().forEach(function (t) { t.stop(); });
        window.__RV_CAM_STREAM__ = null;
      }
    } catch (e) {}
    window.__RV_CAM_DATAURL__ = "";
  };

  if (typeof window.close_ === "function" && !window.__RV_CLOSE_WRAPPED__) {
    window.__RV_CLOSE_WRAPPED__ = true;
    var origCloseModal = window.close_;
    window.close_ = function () {
      window.__stopReviewCamera();
      return origCloseModal.apply(this, arguments);
    };
  }

  window.__openReviewCamera = async function (pid) {
    if (!canWriteReview(pid)) {
      return toast("Review access will open once the seller confirms you received the product.");
    }
    var existing = Array.isArray(window.__RV_IMAGES__) ? window.__RV_IMAGES__ : [];
    if (existing.length >= 4) {
      return toast("You can upload up to 4 photos per review.");
    }
    var safePid = String(pid).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    if (typeof navigator === "undefined" || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      var camFallback = document.getElementById("rv-cam-fallback");
      if (camFallback) camFallback.click();
      else toast("Camera is not available in this browser. Please use Gallery.");
      return;
    }

    window.__stopReviewCamera();
    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
      window.__RV_CAM_STREAM__ = stream;
      window.open_(
        '<div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">' +
            '<h3 style="margin:0;font-size:16px;color:#152B1E">Take Product Photo</h3>' +
            '<button type="button" onclick="close_()" aria-label="Close camera" style="background:none;border:0;font-size:16px;color:#64748B;cursor:pointer">✕</button>' +
          '</div>' +
          '<div class="rv-cam-frame">' +
            '<video id="rv-cam-video" autoplay playsinline muted></video>' +
            '<img id="rv-cam-preview" alt="Captured product" style="display:none">' +
          '</div>' +
          '<div id="rv-cam-live-actions" style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
            '<button type="button" class="rv-btn-sm" onclick="close_()">Cancel</button>' +
            '<button type="button" class="rv-btn-sm primary" style="padding:8px 20px" onclick="window.__captureReviewCamera()">Capture Photo</button>' +
          '</div>' +
          '<div id="rv-cam-confirm-actions" style="display:none;justify-content:space-between;align-items:center;gap:10px">' +
            '<button type="button" class="rv-btn-sm" onclick="window.__retakeReviewCamera()">Retake</button>' +
            '<button type="button" class="rv-btn-sm primary" style="padding:8px 20px" onclick="window.__acceptReviewCamera(\'' + safePid + '\')">Use Photo</button>' +
          '</div>' +
        '</div>',
        "460px"
      );
      setTimeout(function () {
        var videoEl = document.getElementById("rv-cam-video");
        if (videoEl) {
          videoEl.srcObject = stream;
          videoEl.play().catch(function () {});
        }
      }, 40);
    } catch (err) {
      var camInput = document.getElementById("rv-cam-fallback");
      if (camInput) camInput.click();
      else toast("Could not access camera. Please allow camera permission or use Gallery.");
    }
  };

  window.__captureReviewCamera = function () {
    var videoEl = document.getElementById("rv-cam-video");
    var prevEl = document.getElementById("rv-cam-preview");
    var liveBtns = document.getElementById("rv-cam-live-actions");
    var confBtns = document.getElementById("rv-cam-confirm-actions");
    if (!videoEl || !videoEl.videoWidth) return;

    var maxDim = 900;
    var w = videoEl.videoWidth;
    var h = videoEl.videoHeight;
    if (w > maxDim || h > maxDim) {
      if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
      else { w = Math.round((w * maxDim) / h); h = maxDim; }
    }
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    if (ctx) ctx.drawImage(videoEl, 0, 0, w, h);
    var dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    window.__RV_CAM_DATAURL__ = dataUrl;

    if (prevEl) {
      prevEl.src = dataUrl;
      prevEl.style.display = "block";
    }
    videoEl.style.display = "none";
    if (liveBtns) liveBtns.style.display = "none";
    if (confBtns) confBtns.style.display = "flex";
  };

  window.__retakeReviewCamera = function () {
    window.__RV_CAM_DATAURL__ = "";
    var videoEl = document.getElementById("rv-cam-video");
    var prevEl = document.getElementById("rv-cam-preview");
    var liveBtns = document.getElementById("rv-cam-live-actions");
    var confBtns = document.getElementById("rv-cam-confirm-actions");
    if (prevEl) prevEl.style.display = "none";
    if (videoEl) videoEl.style.display = "block";
    if (confBtns) confBtns.style.display = "none";
    if (liveBtns) liveBtns.style.display = "flex";
  };

  window.__acceptReviewCamera = async function (pid) {
    var dataUrl = window.__RV_CAM_DATAURL__;
    if (!dataUrl) return;
    window.__stopReviewCamera();
    if (typeof window.close_ === "function") window.close_();

    var existing = Array.isArray(window.__RV_IMAGES__) ? window.__RV_IMAGES__.slice() : [];
    if (existing.length >= 4) return;

    try {
      var res = await fetch(dataUrl);
      var blob = await res.blob();
      var file = new File([blob], "camera-review-" + Date.now() + ".jpg", { type: "image/jpeg" });
      window.__RV_UPLOADING__ = true;
      refreshReviewUI(pid);
      var upRes = await B.uploadReviewImage(file).catch(function () { return null; });
      existing.push(upRes && upRes.success && upRes.url ? upRes.url : dataUrl);
    } catch (e) {
      existing.push(dataUrl);
    }
    window.__RV_IMAGES__ = existing.slice(0, 4);
    window.__RV_UPLOADING__ = false;
    refreshReviewUI(pid);
  };

  window.__openReviewPhoto = function (url) {
    if (!url || typeof window.open_ !== "function") return;
    window.open_(
      '<div style="text-align:center">' +
        '<h3 style="margin:0 0 12px;color:#152B1E">Buyer Review Photo</h3>' +
        '<img src="' + esc(url) + '" alt="Buyer review photo" style="max-width:100%;max-height:70vh;border-radius:12px;object-fit:contain;border:1px solid #D6E8CA">' +
      '</div>'
    );
  };

  window.__toggleWriteReview = function (pid, forceOpen) {
    var box = document.getElementById("rv_comment");
    if (box) window.__RV_DRAFT__ = box.value;
    var next = typeof forceOpen === "boolean" ? forceOpen : !window.__RV_WRITE_OPEN__;
    if (next && !canWriteReview(pid)) {
      return toast("Only buyers who received this product can write a review. Ask the seller to confirm delivery.");
    }
    window.__RV_WRITE_OPEN__ = next;
    if (next && !window.__RV_STEP__) window.__RV_STEP__ = 1;
    window.__paintReviewsUI(pid, window.__RV_DATA__[pid] || { averageRating: 0, totalCount: 0, reviews: [] });
    if (next) {
      setTimeout(function () {
        var wb = document.getElementById("rv-write-box");
        var ta = document.getElementById("rv_comment");
        if (wb && typeof wb.scrollIntoView === "function") {
          wb.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        if (ta && window.__RV_STEP__ === 3) ta.focus();
      }, 40);
    }
  };

  window.__toggleAllReviews = function (pid, forceOpen) {
    var box = document.getElementById("rv_comment");
    if (box) window.__RV_DRAFT__ = box.value;
    var next = typeof forceOpen === "boolean" ? forceOpen : !window.__RV_ALL_OPEN__;
    window.__RV_ALL_OPEN__ = next;
    window.__paintReviewsUI(pid, window.__RV_DATA__[pid] || { averageRating: 0, totalCount: 0, reviews: [] });
    if (next && window.innerWidth <= 960) {
      setTimeout(function () {
        var panel = document.getElementById("rv-all-panel");
        if (panel && typeof panel.scrollIntoView === "function") {
          panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 40);
    }
  };

  window.__setReviewSort = function (pid, sortVal) {
    var box = document.getElementById("rv_comment");
    if (box) window.__RV_DRAFT__ = box.value;
    window.__RV_SORT__ = sortVal || "latest";
    window.__paintReviewsUI(pid, window.__RV_DATA__[pid] || { averageRating: 0, totalCount: 0, reviews: [] });
  };

  window.__toggleHelpfulReview = function (pid, reviewKey) {
    var box = document.getElementById("rv_comment");
    if (box) window.__RV_DRAFT__ = box.value;
    var map = getHelpfulMap();
    if (map[reviewKey]) delete map[reviewKey];
    else map[reviewKey] = true;
    saveHelpfulMap(map);
    window.__paintReviewsUI(pid, window.__RV_DATA__[pid] || { averageRating: 0, totalCount: 0, reviews: [] });
  };

  window.__postProductReview = async function (pid) {
    if (!canWriteReview(pid)) {
      return toast("Review access will open once the seller confirms you received the product.");
    }
    var box = $("#rv_comment");
    var comment = box ? box.value.trim() : (window.__RV_DRAFT__ || "").trim();
    var rating = window.__REVIEW_STAR__ || 5;
    var images = Array.isArray(window.__RV_IMAGES__) ? window.__RV_IMAGES__.slice(0, 4) : [];
    if (comment.length < 3) {
      return toast("Please write a review comment (at least 3 characters).");
    }
    var submitPid = pid;
    if (!(S.reviewAccessByProduct && S.reviewAccessByProduct[pid])) {
      var prodRow = P.find(function (x) { return String(x && x[0]) === String(pid); });
      var sid = prodRow ? String(prodRow[3] || "") : "";
      if (sid && S.reviewAccessByProduct) {
        var unlockedSameSellerPid = Object.keys(S.reviewAccessByProduct).find(function (k) {
          if (!S.reviewAccessByProduct[k]) return false;
          var kp = P.find(function (x) { return String(x && x[0]) === String(k); });
          return kp && String(kp[3] || "") === sid;
        });
        if (unlockedSameSellerPid) submitPid = unlockedSameSellerPid;
      }
    }
    toast("Submitting feedback...");
    var res = await B.submitReview(submitPid, { rating: rating, comment: comment, images: images }).catch(function () { return null; });
    if (res && res.success) {
      cacheUploadedImages(submitPid, rating, comment, images);
      toast("Feedback submitted successfully! Thanks for your review.");
      window.__RV_DRAFT__ = "";
      window.__RV_WRITE_OPEN__ = false;
      window.__CHAT_REVIEW_OPEN__ = false;
      window.__RV_STEP__ = 1;
      window.__RV_IMAGES__ = [];
      window.__REVIEW_STAR__ = 5;
      await window.__renderLiveReviews(pid, true);
      if (S.page === "enquiries") render();
    } else {
      toast((res && res.error) || "Could not submit review. Please try again.");
    }
  };

  window.__buildWriteReviewBoxHtml = function (pid, onCancelCall) {
    var safePid = String(pid).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    var curStar = window.__REVIEW_STAR__ || 5;
    var attachedImgs = Array.isArray(window.__RV_IMAGES__) ? window.__RV_IMAGES__ : [];
    var isUploading = Boolean(window.__RV_UPLOADING__);
    var cancelHandler = onCancelCall || "";

    var starCols = [1, 2, 3, 4, 5].map(function (n) {
      var isSel = n <= curStar;
      return (
        '<button type="button" aria-label="' + n + ' stars" onclick="window.__setReviewStar(\'' + safePid + '\', ' + n + ')" style="background:transparent;border:none;padding:2px 4px;cursor:pointer;line-height:1;transition:transform 0.12s">' +
          '<span style="color:' + (isSel ? "#F59E0B" : "#D1D5DB") + ';font-size:28px">★</span>' +
        '</button>'
      );
    }).join("");

    var thumbsHtml = attachedImgs.map(function (url, idx) {
      return (
        '<div class="rv-photo-tile">' +
          '<img src="' + esc(url) + '" alt="Selected review photo">' +
          '<button type="button" class="rv-photo-remove" aria-label="Remove photo" onclick="window.__removeReviewImage(\'' + safePid + '\', ' + idx + ')">✕</button>' +
        '</div>'
      );
    }).join("");

    var cameraSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
    var gallerySvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>';

    var sourceBtnsHtml = attachedImgs.length < 4
      ? (
        '<div class="rv-upload-split" style="margin-bottom:0">' +
          '<button type="button" class="rv-source-btn" onclick="window.__openReviewCamera(\'' + safePid + '\')">' +
            cameraSvg + '<span>Camera</span>' +
          '</button>' +
          '<label class="rv-source-btn">' +
            '<input type="file" accept="image/*" multiple style="display:none" onchange="window.__handleReviewFiles(\'' + safePid + '\', this.files)">' +
            gallerySvg + '<span>' + (isUploading ? "Uploading..." : "Gallery") + '</span>' +
          '</label>' +
          '<input id="rv-cam-fallback" type="file" accept="image/*" capture="environment" style="display:none" onchange="window.__handleReviewFiles(\'' + safePid + '\', this.files)">' +
        '</div>'
      )
      : '<span style="font-size:12px;color:#4B5563">4/4 photos attached</span>';

    return (
      '<div id="rv-write-box" class="rv-write-box">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
          '<span style="color:#152B1E;font-size:13px;font-weight:700">Rate &amp; Review</span>' +
          '<span style="font-size:12px;font-weight:700;color:#174B35">' + curStar + ' ★</span>' +
        '</div>' +
        '<div id="rv-star-picker" style="display:flex;align-items:center;gap:4px;margin-bottom:10px">' + starCols + '</div>' +
        '<textarea id="rv_comment" class="rv-comment-input" rows="3" oninput="window.__RV_DRAFT__=this.value" onfocus="this.style.borderColor=\'#174B35\';this.style.background=\'#FFFFFF\';this.style.boxShadow=\'0 0 0 3px rgba(23,75,53,0.08)\'" onblur="this.style.borderColor=\'#CFE3C4\';this.style.background=\'#F8FBF6\';this.style.boxShadow=\'none\'" style="width:100%;box-sizing:border-box;border-radius:14px;border:1.5px solid #CFE3C4;background:#F8FBF6;padding:12px 14px;font-size:13.5px;line-height:1.5;color:#152B1E;resize:none;outline:none;transition:border-color 0.18s,background 0.18s,box-shadow 0.18s" placeholder="Share your experience with this seller, product quality, and delivery...">' + esc(window.__RV_DRAFT__ || "") + '</textarea>' +
        (thumbsHtml ? '<div class="rv-photo-grid" style="margin-top:8px">' + thumbsHtml + '</div>' : '') +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap">' +
          sourceBtnsHtml +
          '<div style="display:flex;gap:6px;flex-shrink:0;margin-left:auto">' +
            (cancelHandler ? '<button type="button" class="rv-btn-sm" onclick="' + cancelHandler + '">Cancel</button>' : '') +
            '<button type="button" class="rv-btn-sm primary" onclick="window.__postProductReview(\'' + safePid + '\')">Submit</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  };

  window.__paintReviewsUI = function (pid, data) {
    var rvEl = document.getElementById("rv");
    if (!rvEl) return;
    window.__RV_DATA__[pid] = data || { averageRating: 0, totalCount: 0, reviews: [] };
    rvEl.setAttribute("data-live-pid", String(pid));

    var safePid = String(pid).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    var hasAccess = canWriteReview(pid, data);
    if (!hasAccess && window.__RV_WRITE_OPEN__) {
      window.__RV_WRITE_OPEN__ = false;
    }
    var writeOpen = Boolean(window.__RV_WRITE_OPEN__) && hasAccess;
    var allOpen = Boolean(window.__RV_ALL_OPEN__);
    if (allOpen) rvEl.classList.add("rv-split");
    else rvEl.classList.remove("rv-split");

    var avg = Number((data && data.averageRating) || 0);
    var total = Number((data && data.totalCount) || 0);
    if (pid) {
      window.__PROD_VIEWS__ = window.__PROD_VIEWS__ || {};
      window.__PROD_VIEWS__[prod.id] = Number(prod.viewsCount || 0);

      window.__LIVE_RT__ = window.__LIVE_RT__ || {};
      if (total > 0 || !window.__LIVE_RT__[pid]) {
        window.__LIVE_RT__[pid] = [avg, total];
      }
      if (typeof RT !== "undefined" && (total > 0 || !RT[pid])) {
        RT[pid] = [avg, total];
      }
    }

    var rawDist = data && Array.isArray(data.distribution) ? data.distribution : [];
    var distMap = {};
    rawDist.forEach(function (d) { distMap[Number(d.star)] = d; });
    var dist = [5, 4, 3, 2, 1].map(function (st) {
      return distMap[st] || { star: st, count: 0, percent: 0 };
    });

    var reviews = data && Array.isArray(data.reviews) ? data.reviews : [];
    var helpfulMap = getHelpfulMap();

    var getReviewKey = function (r, idx) {
      return String(pid) + ":" + String(r.id || r._id || ((r.buyerName || "buyer") + "_" + (r.createdAt || idx)));
    };

    var getHelpfulCount = function (r, key) {
      var base = Number(r.helpfulCount || r.helpful || 0);
      return base + (helpfulMap[key] ? 1 : 0);
    };

    var sentimentMeta = {
      5: { label: "Very Good", color: "#1C9C4B" },
      4: { label: "Good", color: "#1C9C4B" },
      3: { label: "Ok-Ok", color: "#F4B400" },
      2: { label: "Bad", color: "#F59E0B" },
      1: { label: "Very Bad", color: "#E07A16" }
    };

    var barsHtml = dist.map(function (d) {
      var meta = sentimentMeta[d.star] || { label: d.star + "★", color: "#1C9C4B" };
      var pct = Math.max(0, Math.min(100, Number(d.percent || 0)));
      return (
        '<div class="rv-bar-row">' +
          '<span style="font-weight:500;color:#1F2937">' + meta.label + '</span>' +
          '<div style="height:9px;background:#EFEFEF;border-radius:99px;overflow:hidden">' +
            '<div style="width:' + pct + '%;' + (pct > 0 ? 'min-width:6px;' : '') + 'height:100%;background:' + meta.color + ';border-radius:99px;transition:width 0.25s ease"></div>' +
          '</div>' +
          '<span style="text-align:right;color:#374151;font-weight:500">' + pct + '%</span>' +
        '</div>'
      );
    }).join("");

    var thumbUpSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>';

    var renderReviewItem = function (r, idx) {
      var rKey = getReviewKey(r, idx);
      var safeKey = rKey.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
      var initials = String(r.buyerName || "B").trim().split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 1).toUpperCase() || "B";
      var dt = r.timeLabel ? r.timeLabel : ("Posted " + (r.updatedAt || r.createdAt ? fmtDate(r.updatedAt || r.createdAt) : "Recent"));
      var helpfulCnt = getHelpfulCount(r, rKey);
      var voted = Boolean(helpfulMap[rKey]);
      var ratingNum = Math.max(1, Math.min(5, Math.round(Number(r.rating || 5))));
      var avatarHtml = r.avatarImg
        ? '<img class="rv-avatar-img" src="' + esc(r.avatarImg) + '" alt="' + esc(r.buyerName || "Buyer") + '" onerror="this.style.display=\'none\'">'
        : '<div class="rv-avatar">' + esc(initials) + '</div>';

      var uploadedPhotos = [];
      if (Array.isArray(r.images)) {
        r.images.forEach(function (u) { if (u) uploadedPhotos.push(u); });
      } else if (Array.isArray(r.photos)) {
        r.photos.forEach(function (u) { if (u) uploadedPhotos.push(u); });
      }
      if (r.imageUrl && uploadedPhotos.indexOf(r.imageUrl) < 0) {
        uploadedPhotos.push(r.imageUrl);
      }
      if (uploadedPhotos.length === 0) {
        uploadedPhotos = getCachedImagesForReview(pid, r);
      }

      var photosHtml = uploadedPhotos.length > 0
        ? '<div class="rv-review-photos">' + uploadedPhotos.slice(0, 4).map(function (u) {
            var safeUrl = String(u).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
            return '<img src="' + esc(u) + '" alt="Buyer photo" onclick="window.__openReviewPhoto(\'' + safeUrl + '\')" onerror="this.style.display=\'none\'">';
          }).join("") + '</div>'
        : "";

      return (
        '<div class="rv-item">' +
          '<div style="display:flex;align-items:flex-start;gap:12px;flex:1;min-width:0">' +
            avatarHtml +
            '<div style="flex:1;min-width:0">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                '<span style="font-weight:700;font-size:14.5px;color:#152B1E">' + esc(r.buyerName || "Verified Buyer") + '</span>' +
                '<span class="rv-rating-pill">' + ratingNum + '★</span>' +
                '<span style="font-size:12.5px;color:#6B7280">' + esc(dt) + '</span>' +
              '</div>' +
              '<p style="margin:6px 0 8px;font-size:13.5px;color:#1F2937;line-height:1.5;word-break:break-word">' + esc(r.comment) + '</p>' +
              photosHtml +
              '<button type="button" class="rv-helpful-btn' + (voted ? ' voted' : '') + '" style="margin-top:6px" onclick="window.__toggleHelpfulReview(\'' + safePid + '\', \'' + safeKey + '\')">' +
                thumbUpSvg + '<span>Helpful (' + helpfulCnt + ')</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    };

    var writeBoxHtml = hasAccess ? window.__buildWriteReviewBoxHtml(pid) : "";

    var peopleIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#1C8B48"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>';
    var chatIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#1C8B48"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM7 9h10v2H7V9zm6 5H7v-2h6v2zm4-6H7V6h10v2z"/></svg>';
    var leafIcon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="#68B82B"><path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75"/></svg>';
    var lockIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#156D3B" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

    var prodObj = P.find(function (x) { return x[0] == pid; });
    var sellerInfo = prodObj && prodObj[3] && typeof SEL !== "undefined" ? SEL[prodObj[3]] : null;
    var sellerLabel = sellerInfo && sellerInfo[0] ? String(sellerInfo[0]) : "";
    var hasEnqForProduct = Boolean(S.enqIdByProduct && S.enqIdByProduct[pid]);
    var ctaBannerHtml = hasAccess
      ? ""
      : (
        '<div class="rv-locked-banner">' +
          '<div style="display:flex;align-items:center;gap:10px;flex:1;min-width:200px">' +
            lockIcon +
            '<div>' +
              '<div style="font-weight:700;font-size:13.5px;color:#152B1E">Verified Buyer Reviews Only</div>' +
              '<div style="font-size:12px;color:#586B5E">' +
                (hasEnqForProduct
                  ? "Rate &amp; Review opens automatically once the seller marks your product as delivered."
                  : "Enquire and receive the product from the seller — the seller will grant review access after delivery.") +
              '</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="rv-pill-btn" onclick="window.openSellerChat(\'' + safePid + '\')">' +
            (hasEnqForProduct ? "Open Seller Chat" : "Connect with Seller") +
          '</button>' +
        '</div>'
      );

    var headerWriteActionHtml = hasAccess
      ? '<span class="rv-sample-tag" style="color:#15803D;background:#ECFDF5;border:1px solid #A7F3D0">✓ Verified Buyer</span>'
      : '<span class="rv-sample-tag" style="color:#4E6D45">Delivery Required to Review</span>';

    var sellerIdVal = prodObj && prodObj[3] ? String(prodObj[3]) : "";
    var sellerProdsCount = sellerIdVal
      ? P.filter(function (row) { return row && String(row[3] || "") === sellerIdVal; }).length
      : 0;
    var safeSid = sellerIdVal.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    var rawTypeLabel = sellerInfo && sellerInfo[1] ? String(sellerInfo[1]) : "";
    var sellerTypeLabel = rawTypeLabel && !/^cat_/i.test(rawTypeLabel) ? rawTypeLabel : "Verified Seller";
    var sellerLocLabel = sellerInfo && sellerInfo[2] ? String(sellerInfo[2]) : "India";
    var sellerDetailsCardHtml = sellerIdVal
      ? (
        '<div style="margin-top:16px;padding-top:14px;border-top:1px solid #E5EFE0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
          '<div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">' +
            '<div style="width:40px;height:40px;border-radius:12px;background:#EBF8E1;border:1px solid #C5E8A7;color:#174B35;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;flex-shrink:0">' +
              esc((sellerLabel || "S").charAt(0).toUpperCase()) +
            '</div>' +
            '<div style="min-width:0">' +
              '<div style="font-size:14px;font-weight:800;color:#0B311E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(sellerLabel || "Verified Seller") + '</div>' +
              '<div style="font-size:12px;color:#586B5E;margin-top:2px">' + esc(sellerTypeLabel) + ' · ' + esc(sellerLocLabel) + ' · ' + sellerProdsCount + ' ' + (sellerProdsCount === 1 ? "Product" : "Products") + '</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn-primary-green" style="padding:8px 16px;font-size:12.5px;border-radius:999px;flex-shrink:0" onclick="window.__openSellerProductsPage(\'' + safeSid + '\')">Products (' + sellerProdsCount + ') →</button>' +
        '</div>'
      )
      : "";

    var leftCardHtml =
      '<div class="rv-card">' +
        '<div class="rv-head">' +
          '<h3 class="rv-title">' + peopleIcon + '<span>Seller Ratings &amp; Reviews' + (sellerLabel ? ' · ' + esc(sellerLabel) : '') + '</span></h3>' +
          '<div class="rv-actions">' + headerWriteActionHtml + '</div>' +
        '</div>' +
        writeBoxHtml +
        '<div class="rv-summary-grid" style="margin-bottom:0">' +
          '<div class="rv-score-badge">' +
            '<div style="font-size:38px;font-weight:800;line-height:1.05;display:flex;align-items:center;justify-content:center;gap:4px">' + avg.toFixed(1) + '<span style="font-size:22px">★</span></div>' +
            '<div style="font-size:13px;opacity:0.94;margin-top:8px;line-height:1.4">' + total + ' ' + (total === 1 ? "rating" : "ratings") + '</div>' +
            '<div style="font-size:13px;opacity:0.94;line-height:1.4">' + reviews.length + ' ' + (reviews.length === 1 ? "review" : "reviews") + '</div>' +
          '</div>' +
          '<div>' + barsHtml + '</div>' +
        '</div>' +
        sellerDetailsCardHtml +
      '</div>';

    var rightCardHtml = "";
    if (allOpen) {
      var sortKey = window.__RV_SORT__ || "latest";
      var sortedReviews = reviews.map(function (r, idx) {
        return { r: r, idx: idx, key: getReviewKey(r, idx) };
      });
      sortedReviews.sort(function (a, b) {
        if (sortKey === "highest") {
          return Number(b.r.rating || 0) - Number(a.r.rating || 0);
        }
        if (sortKey === "lowest") {
          return Number(a.r.rating || 0) - Number(b.r.rating || 0);
        }
        if (sortKey === "helpful") {
          return getHelpfulCount(b.r, b.key) - getHelpfulCount(a.r, a.key);
        }
        var ta = new Date(a.r.updatedAt || a.r.createdAt || 0).getTime();
        var tb = new Date(b.r.updatedAt || b.r.createdAt || 0).getTime();
        return tb - ta;
      });

      var allListHtml = sortedReviews.length > 0
        ? sortedReviews.map(function (item) { return renderReviewItem(item.r, item.idx); }).join("")
        : '<div style="padding:24px;border:1px dashed #CBD5E1;border-radius:14px;text-align:center;color:#586B5E;font-size:13px;background:#F8FAF6">No seller reviews yet.</div>';

      rightCardHtml =
        '<div id="rv-all-panel" class="rv-card">' +
          '<div class="rv-head">' +
            '<h3 class="rv-title">' + chatIcon + '<span>Seller Reviews</span></h3>' +
            '<div class="rv-actions">' +
              '<select class="rv-sort-select" aria-label="Sort seller reviews" onchange="window.__setReviewSort(\'' + safePid + '\', this.value)">' +
                '<option value="latest"' + (sortKey === "latest" ? " selected" : "") + '>Latest First</option>' +
                '<option value="highest"' + (sortKey === "highest" ? " selected" : "") + '>Highest Rated</option>' +
                '<option value="lowest"' + (sortKey === "lowest" ? " selected" : "") + '>Lowest Rated</option>' +
                '<option value="helpful"' + (sortKey === "helpful" ? " selected" : "") + '>Most Helpful</option>' +
              '</select>' +
              '<button type="button" onclick="window.__toggleAllReviews(\'' + safePid + '\', false)" aria-label="Close product reviews" style="background:#F2F8EC;border:1px solid #D6E8CA;border-radius:999px;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;color:#152B1E;font-size:14px;cursor:pointer">✕</button>' +
            '</div>' +
          '</div>' +
          '<div class="rv-all-list">' + allListHtml + '</div>' +
          ctaBannerHtml +
        '</div>';
    } else {
      var rightLiveListHtml = reviews.length > 0
        ? reviews.slice(0, 3).map(function (r, idx) { return renderReviewItem(r, idx); }).join("")
        : '<div style="padding:22px;border:1px dashed #CBD5E1;border-radius:14px;text-align:center;color:#586B5E;font-size:13px;background:#F8FAF6">No seller reviews yet.</div>';

      rightCardHtml =
        '<div class="rv-card">' +
          '<div class="rv-head" style="margin-bottom:10px">' +
            '<h3 class="rv-title">' + chatIcon + '<span>Seller Reviews</span></h3>' +
          '</div>' +
          '<div>' + rightLiveListHtml + '</div>' +
          (reviews.length > 0
            ? '<div style="display:flex;justify-content:flex-end;margin-top:14px"><button type="button" class="rv-pill-btn" onclick="window.__toggleAllReviews(\'' + safePid + '\', true)"><span>View All Reviews →</span></button></div>'
            : "") +
          ctaBannerHtml +
        '</div>';
    }

    rvEl.innerHTML = leftCardHtml + rightCardHtml;
  };

  window.__renderLiveReviews = async function (pid, keepUiState) {
    if (!keepUiState && window.__RV_LAST_PID__ !== pid) {
      window.__RV_LAST_PID__ = pid;
      window.__RV_WRITE_OPEN__ = false;
      window.__RV_ALL_OPEN__ = false;
      window.__RV_SORT__ = "latest";
      window.__RV_DRAFT__ = "";
      window.__RV_STEP__ = 1;
      window.__RV_IMAGES__ = [];
      window.__RV_UPLOADING__ = false;
      window.__REVIEW_STAR__ = 5;
    }
    window.__paintReviewsUI(pid, window.__RV_DATA__[pid] || { averageRating: 0, totalCount: 0, reviews: [] });

    var prodRow = P.find(function (row) { return String(row && row[0]) === String(pid); });
    var sid = prodRow ? String(prodRow[3] || "") : "";
    var sellerPids = sid
      ? P.filter(function (row) { return row && String(row[3] || "") === sid; }).map(function (row) { return String(row[0]); })
      : [String(pid)];
    if (sellerPids.indexOf(String(pid)) === -1) sellerPids.unshift(String(pid));

    var responses = await Promise.all(
      sellerPids.map(function (spid) {
        return B.fetchReviews(spid).catch(function () { return null; });
      })
    );

    var mergedReviews = [];
    var seenIds = {};
    var anyAccess = false;
    var hadSuccess = false;
    responses.forEach(function (res) {
      if (!res || !res.success) return;
      hadSuccess = true;
      var d = res.raw || res.data || res;
      if (d && d.hasReviewAccess) anyAccess = true;
      var list = d && Array.isArray(d.reviews) ? d.reviews : [];
      list.forEach(function (r) {
        var rid = r && (r.id || r._id);
        var dedupKey = rid ? String(rid) : JSON.stringify([r.buyerName || "", r.rating || 0, r.comment || "", r.createdAt || ""]);
        if (!seenIds[dedupKey]) {
          seenIds[dedupKey] = true;
          mergedReviews.push(r);
        }
      });
    });

    if (hadSuccess) {
      mergedReviews.sort(function (a, b) {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
      var counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      var sumStars = 0;
      mergedReviews.forEach(function (r) {
        var st = Math.max(1, Math.min(5, Math.round(Number(r.rating || 0))));
        counts[st] = (counts[st] || 0) + 1;
        sumStars += Number(r.rating || 0);
      });
      var totalCount = mergedReviews.length;
      var averageRating = totalCount > 0 ? Number((sumStars / totalCount).toFixed(1)) : 0;
      var distribution = [5, 4, 3, 2, 1].map(function (st) {
        return {
          star: st,
          count: counts[st],
          percent: totalCount > 0 ? Math.round((counts[st] / totalCount) * 100) : 0,
        };
      });
      var mergedPayload = {
        averageRating: averageRating,
        totalCount: totalCount,
        distribution: distribution,
        reviews: mergedReviews,
        hasReviewAccess: anyAccess,
      };
      sellerPids.forEach(function (spid) {
        window.__RV_DATA__[spid] = mergedPayload;
        window.__PROD_VIEWS__ = window.__PROD_VIEWS__ || {};
      window.__PROD_VIEWS__[prod.id] = Number(prod.viewsCount || 0);

      window.__LIVE_RT__ = window.__LIVE_RT__ || {};
        window.__LIVE_RT__[spid] = [averageRating, totalCount];
        if (typeof RT !== "undefined") RT[spid] = [averageRating, totalCount];
      });
      window.__paintReviewsUI(pid, mergedPayload);
    }
  };

  var filterHeroCat = function (keyword) {
    var kw = String(keyword || "").toLowerCase();
    var matchCat = CAT.find(function (c) {
      return String(c).toLowerCase().indexOf(kw) >= 0;
    });
    S.fl = matchCat ? { cat: [matchCat] } : {};
    go("discover");
  };
  window.__filterHeroCat = filterHeroCat;

  var setHeroSlide = function (idx) {
    var extraBanners = Array.isArray(window.__LIVE_HERO_BANNERS__) ? window.__LIVE_HERO_BANNERS__ : [];
    var total = 3 + extraBanners.length;
    var nextIdx = ((idx % total) + total) % total;
    window.__PIBI_HERO_IDX__ = nextIdx;
    var track = document.getElementById("pibiHeroTrack");
    if (track) track.style.transform = "translateX(-" + (nextIdx * 100) + "%)";
    var dots = document.querySelectorAll("#pibiHeroDots .hero-dot");
    dots.forEach(function (d, i) {
      if (i === nextIdx) d.classList.add("active");
      else d.classList.remove("active");
    });
  };
  window.__setHeroSlide = setHeroSlide;

  var startHeroAuto = function () {
    if (window.__PIBI_HERO_TIMER__) clearInterval(window.__PIBI_HERO_TIMER__);
    window.__PIBI_HERO_TIMER__ = setInterval(function () {
      if (S.page !== "home" || window.__PIBI_HERO_PAUSED__) return;
      if (!document.getElementById("pibiHeroTrack")) return;
      setHeroSlide((window.__PIBI_HERO_IDX__ || 0) + 1);
    }, 4200);
  };

  var PIBI_STATIC_PRODUCTS = [
    { id: "pibi-1", name: "Organic Foxtail Millet", cat: "Agricultural Product", badge: "badge-agri", origin: "Salem, Tamil Nadu", moq: "25 kg", img: "/images/pibi/prod-1.jpg", desc: "Sun-dried, unpolished foxtail millet sourced directly from smallholder farms in Salem. Ideal for food processing, millet-based snacks, and retail." },
    { id: "pibi-2", name: "Fresh Tomatoes", cat: "Agricultural Product", badge: "badge-agri", origin: "Madurai, Tamil Nadu", moq: "50 kg", img: "/images/pibi/prod-2.jpg", desc: "Farm-fresh red tomatoes harvested at peak ripeness from verified growers in Madurai." },
    { id: "pibi-3", name: "Cold-Pressed Groundnut Oil", cat: "Value-Added Product", badge: "badge-value", origin: "Erode, Tamil Nadu", moq: "20 L", img: "/images/pibi/prod-3.jpg", desc: "Traditional wood-pressed unrefined groundnut oil with rich natural aroma." },
    { id: "pibi-4", name: "Natural Turmeric Powder", cat: "Organic Product", badge: "badge-organic", origin: "Erode, Tamil Nadu", moq: "10 kg", img: "/images/pibi/prod-4.jpg", desc: "High-curcumin Erode turmeric fingers stone-ground to fine natural powder." },
    { id: "pibi-5", name: "Organic Millet Penne Pasta", cat: "Value-Added Product", badge: "badge-value", origin: "Coimbatore, Tamil Nadu", moq: "15 kg", img: "/images/pibi/prod-5.jpg", desc: "Nutritious multi-millet penne pasta crafted for clean-label retail and foodservice." },
    { id: "pibi-6", name: "Raw Unprocessed Maize", cat: "Raw Materials", badge: "badge-raw", origin: "Pollachi, Tamil Nadu", moq: "100 kg", img: "/images/pibi/prod-6.jpg", desc: "Graded yellow maize kernels suitable for milling, starch extraction, and feed." },
    { id: "pibi-7", name: "Natural Beetroot Food Colour", cat: "Derived Ingredients", badge: "badge-derived", origin: "Hosur, Tamil Nadu", moq: "5 kg", img: "/images/pibi/prod-7.jpg", desc: "100% plant-derived crimson beetroot powder for bakery, confectionery, and beverages." },
    { id: "pibi-8", name: "Stone-Ground Millet Flour", cat: "Derived Ingredients", badge: "badge-derived", origin: "Thanjavur, Tamil Nadu", moq: "25 kg", img: "/images/pibi/prod-8.jpg", desc: "Finely milled whole-grain millet flour for commercial baking and food manufacturing." }
  ];

  var catImgForName = function (catName, idx) {
    if (window.__CAT_IMG_MAP__ && window.__CAT_IMG_MAP__[catName]) {
      return window.__CAT_IMG_MAP__[catName];
    }
    var c = String(catName || "").toLowerCase();
    if (c.indexOf("organic") >= 0) return "/images/pibi/cat-1.jpg";
    if (c.indexOf("raw") >= 0) return "/images/pibi/cat-2.jpg";
    if (c.indexOf("derived") >= 0 || c.indexOf("dairy") >= 0 || c.indexOf("spice") >= 0) return "/images/pibi/cat-3.jpg";
    if (c.indexOf("value") >= 0 || c.indexOf("oil") >= 0) return "/images/pibi/cat-4.jpg";
    return "/images/pibi/cat-" + (idx % 5) + ".jpg";
  };

  window.__togglePibiLike = function (id, btn) {
    var likes = memPibiSavedIds.slice();
    var idx = likes.indexOf(id);
    var nowSaved = idx < 0;
    if (nowSaved) likes.push(id);
    else likes.splice(idx, 1);
    memPibiSavedIds = likes;
    if (btn) {
      if (nowSaved) btn.classList.add("saved");
      else btn.classList.remove("saved");
      var svg = btn.querySelector("svg");
      if (svg) svg.setAttribute("fill", nowSaved ? "#68B82B" : "none");
    }
    toast(nowSaved ? "Saved to favourites" : "Removed from favourites");
    if (S.page === "saved") render();
  };

  window.__openPibiStaticDetail = function (idx) {
    var item = PIBI_STATIC_PRODUCTS[idx];
    if (!item) return;
    var liveMatch = P.find(function (p) {
      return String(p[1] || "").toLowerCase() === item.name.toLowerCase();
    });
    if (liveMatch) {
      view(liveMatch[0]);
      return;
    }
    open_(
      '<div style="display:grid;grid-template-columns:220px 1fr;gap:20px;align-items:start">' +
        '<img src="' + esc(item.img) + '" alt="' + esc(item.name) + '" style="width:100%;height:230px;object-fit:cover;border-radius:16px" />' +
        '<div>' +
          '<span class="cat-badge ' + item.badge + '">' + esc(item.cat) + '</span>' +
          '<h3 style="margin:8px 0 6px;color:#0B311E">' + esc(item.name) + '</h3>' +
          '<p style="color:#586B5E;font-size:13.5px;line-height:1.5;margin:0 0 12px">' + esc(item.desc) + '</p>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#EBF8E1;padding:10px 12px;border-radius:12px;font-size:13px;margin-bottom:14px">' +
            '<div><span style="display:block;color:#586B5E;font-size:11px">Origin</span><b>' + esc(item.origin) + '</b></div>' +
            '<div><span style="display:block;color:#586B5E;font-size:11px">Minimum Order</span><b>' + esc(item.moq) + '</b></div>' +
          '</div>' +
          '<button type="button" class="btn-primary-green" style="width:100%" onclick="close_();window.__filterHeroCat(\'' + esc(item.cat.split(" ")[0]) + '\')">Find Verified Sellers →</button>' +
        '</div>' +
      '</div>'
    );
  };

  var startCatAutoScroll = function () {
    if (window.__PIBI_CAT_RAF__) cancelAnimationFrame(window.__PIBI_CAT_RAF__);
    var step = function () {
      var track = document.querySelector("#v .ct");
      if (track && S.page === "home" && !window.__PIBI_CAT_PAUSED__) {
        var half = track.scrollWidth / 2;
        if (half > track.clientWidth) {
          track.scrollLeft += 0.7;
          if (track.scrollLeft >= half) {
            track.scrollLeft -= half;
          }
        }
      }
      window.__PIBI_CAT_RAF__ = requestAnimationFrame(step);
    };
    window.__PIBI_CAT_RAF__ = requestAnimationFrame(step);
  };

  var renderPibiStaticCard = function (item, idx) {
    var savedIds = memPibiSavedIds;
    var isSaved = savedIds.indexOf(item.id) >= 0;
    return (
      '<article class="product-card" onclick="window.__openPibiStaticDetail(' + idx + ')" style="cursor:pointer">' +
        '<div class="product-thumb-wrap">' +
          '<img src="' + esc(item.img) + '" alt="' + esc(item.name) + '" />' +
          '<button type="button" class="card-like-btn ' + (isSaved ? "saved" : "") + '" aria-label="Save product" onclick="event.stopPropagation();window.__togglePibiLike(\'' + item.id + '\', this)">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="' + (isSaved ? "#68B82B" : "none") + '" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="product-info">' +
          '<div class="product-top-row">' +
            '<span class="cat-badge ' + item.badge + '">' + esc(item.cat) + '</span>' +
          '</div>' +
          '<h4 class="product-title">' + esc(item.name) + '</h4>' +
          '<div class="product-meta-row">' +
            '<span class="meta-line">' +
              '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>' +
              '<span>' + esc(item.origin) + '</span>' +
            '</span>' +
            '<span class="moq-pill">MOQ: ' + esc(item.moq) + '</span>' +
          '</div>' +
          '<button type="button" class="btn-view-details" onclick="event.stopPropagation();window.__openPibiStaticDetail(' + idx + ')">View details →</button>' +
        '</div>' +
      '</article>'
    );
  };

  var badgeClassForCat = function (catName) {
    var c = String(catName || "").toLowerCase();
    if (c.indexOf("organic") >= 0) return "badge-organic";
    if (c.indexOf("raw") >= 0) return "badge-raw";
    if (c.indexOf("derived") >= 0) return "badge-derived";
    if (c.indexOf("value") >= 0) return "badge-value";
    return "badge-agri";
  };

  var formatRatingBadge = function (avg, cnt) {
    if (cnt > 0) {
      return '<span style="color:#F59E0B;font-weight:800">★ ' + Number(avg || 0).toFixed(1) + '</span> <span style="color:#586B5E">(' + cnt + ' ' + (cnt === 1 ? "review" : "reviews") + ')</span>';
    }
    return '<span style="color:#819286">☆ 0 reviews</span>';
  };

  var renderPibiLiveProductCard = function (p) {
    var id = p[0];
    var title = p[1];
    var catName = CAT[p[2]] || "Agricultural Products";
    var sellerInfo = (typeof SEL !== "undefined" && SEL[p[3]]) || [];
    var sellerName = sellerInfo[0] || catName;
    var origin = p[4] || sellerInfo[2] || "India";
    var moq = p[6] || 25;
    var availRaw = String(p[7] || "Available").trim();
    var availLow = availRaw.toLowerCase();
    var availBg = "#EEF7EA";
    var availColor = "#15803D";
    var availBorder = "#D1E7D3";
    var availDot = "#16A34A";
    if (availLow.indexOf("out") >= 0 || availLow.indexOf("unavail") >= 0) {
      availBg = "#FEE2E2";
      availColor = "#B91C1C";
      availBorder = "#FECACA";
      availDot = "#DC2626";
    } else if (availLow.indexOf("limit") >= 0 || availLow.indexOf("low") >= 0) {
      availBg = "#FEF3C7";
      availColor = "#B45309";
      availBorder = "#FDE68A";
      availDot = "#D97706";
    }
    var availBadgeHtml =
      '<div class="ulavan-featured-avail" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:4px 14px;margin:2px auto 6px;border-radius:999px;font-size:12px;font-weight:700;line-height:1.2;background:' +
      availBg + ';color:' + availColor + ';border:1px solid ' + availBorder + ';width:fit-content;max-width:100%;box-sizing:border-box;">' +
        '<span style="width:9px;height:9px;border-radius:999px;background:' + availDot + ';display:inline-block;flex:none"></span>' +
        '<span>' + esc(availRaw) + '</span>' +
      '</div>';
    var unit = p[11] || "kg";
    var priceDisplay = p[10] ? String(p[10]) : "Price on request";
    var isSaved = (S.saved || []).indexOf(id) >= 0;
    var thumbSrc = IMG[id] || catImgForName(catName, p[2] || 0);
    var safeId = String(id).replace(/'/g, "\\'");
    var rt = (window.__LIVE_RT__ && window.__LIVE_RT__[id]) || (typeof RT !== "undefined" && RT[id]) || [0, 0];
    var avgScore = Number(rt[1] || 0) > 0 && Number(rt[0] || 0) > 0 ? Number(rt[0]).toFixed(1) : "0.0";
    var reviewCount = Number(rt[1] || 0);
    var reviewPillHtml =
      '<span class="ulavan-featured-review-pill">' +
        (reviewCount > 0 ? esc(avgScore) + ' ★ (' + reviewCount + ')' : '0.0 ★ (0)') +
      '</span>';
    return (
      '<article class="ulavan-featured-card" onclick="view(\'' + safeId + '\')">' +
        '<div class="ulavan-featured-img-wrap">' +
          '<span class="ulavan-featured-badge">Verified</span>' +
          '<img src="' + esc(thumbSrc) + '" alt="' + esc(title) + '" />' +
        '</div>' +
        '<div class="ulavan-featured-body">' +
          '<h4 class="ulavan-featured-title">' + esc(title) + '</h4>' +
          '<div class="ulavan-featured-moq">MOQ ' + esc(String(moq)) + ' ' + esc(unit) + '</div>' +
          '<div class="ulavan-featured-seller-row">' +
            (sellerName ? '<span class="ulavan-featured-seller">' + esc(sellerName) + '</span>' : '') +
            reviewPillHtml +
          '</div>' +
          '<div class="ulavan-featured-price">' + esc(priceDisplay) + '</div>' +
          availBadgeHtml +
          '<div class="ulavan-featured-actions">' +
            '<button type="button" class="ulavan-featured-more-btn" onclick="event.stopPropagation();view(\'' + safeId + '\')">More &rarr;</button>' +
            '<button type="button" class="ulavan-featured-tick-box ' + (isSaved ? "saved" : "") + '" title="' + (isSaved ? "Saved — Click to remove" : "Save product") + '" aria-label="' + (isSaved ? "Saved" : "Save product") + '" onclick="event.stopPropagation();sv(\'' + safeId + '\')">' +
              '<svg width="14" height="14" viewBox="0 0 24 24" fill="' + (isSaved ? "#e11d48" : "none") + '" stroke="' + (isSaved ? "#e11d48" : "#174B35") + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  };
  window.card = renderPibiLiveProductCard;

  var ensureFeaturedGridCss = function () {
    if (document.getElementById("ulavan-featured-card-css")) return;
    var stCard = document.createElement("style");
    stCard.id = "ulavan-featured-card-css";
    stCard.textContent =
      ".ulavan-featured-card{background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;height:100%;cursor:pointer;box-shadow:0 2px 10px rgba(15,23,42,0.03);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;}" +
      ".ulavan-featured-card:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(15,23,42,0.08);border-color:#86efac;}" +
      ".ulavan-featured-img-wrap{position:relative;width:100%;height:190px;min-height:190px;max-height:190px;background:#f7faf6;padding:12px;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;}" +
      "@media(max-width:640px){.ulavan-featured-img-wrap{height:150px;min-height:150px;max-height:150px;padding:8px;}}" +
      ".ulavan-featured-img-wrap img{width:100%!important;height:100%!important;object-fit:contain!important;object-position:center!important;display:block!important;}" +
      ".ulavan-featured-badge{position:absolute;top:10px;left:10px;background:#68B82B;color:#ffffff;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:6px;line-height:1.2;z-index:2;}" +
      ".ulavan-featured-like{position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:999px;border:1px solid #e5e7eb;background:rgba(255,255,255,0.95);display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.08);z-index:2;}" +
      ".ulavan-featured-body{padding:14px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:5px;flex:1;}" +
      ".ulavan-featured-title{margin:0;font-size:15px;font-weight:800;color:#0B3C26;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}" +
      ".ulavan-featured-moq{font-size:12px;color:#64748b;font-weight:600;}" +
      ".ulavan-featured-seller-row{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;max-width:100%;}" +
      ".ulavan-featured-seller{display:inline-flex;align-items:center;justify-content:center;max-width:100%;padding:2px 10px;border-radius:999px;background:#eef7ee;border:1px solid #d1e7d3;color:#174B35;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      ".ulavan-featured-review-pill{display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;border-radius:999px;background:#174B35;color:#ffffff;font-size:11px;font-weight:800;white-space:nowrap;}" +
      ".ulavan-featured-price{font-size:16px;font-weight:800;color:#111827;margin:4px 0 6px;}" +
      ".ulavan-featured-actions{margin-top:auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;}" +
      ".ulavan-featured-more-btn{padding:6px 14px;border-radius:8px;border:0;background:#114B35;color:#ffffff;font-size:11.5px;font-weight:700;line-height:1.2;white-space:nowrap;cursor:pointer;transition:background .15s ease,color .15s ease;}" +
      ".ulavan-featured-more-btn:hover,.ulavan-featured-card:hover .ulavan-featured-more-btn{background:#C5F340;color:#0B3C26;}" +
      ".ulavan-featured-tick-box{width:30px;height:28px;border-radius:8px;border:1px solid #C5E3B8;background:#EEF7EA;color:#174B35;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:transform .15s ease,background .15s ease,border-color .15s ease;}" +
      ".ulavan-featured-tick-box.saved{border-color:#C5F340;background:#C5F340;}" +
      ".ulavan-featured-tick-box:hover{background:#C5F340;border-color:#C5F340;transform:scale(1.04);}";
    document.head.appendChild(stCard);
  };

  var applyBuyerPageTheme = function () {
    var pt = window.__LIVE_PAGE_THEME__;
    if (!document || !document.body) return;
    var styleId = "pibiCustomThemeVars";
    var customStyleEl = document.getElementById(styleId);
    if (pt && (pt.headingColor || pt.accentColor)) {
      var cssRules = [];
      if (pt.headingColor) {
        cssRules.push(".sx h3 { color: " + pt.headingColor + " !important; }");
      }
      if (pt.accentColor) {
        cssRules.push(".pibi-cat-pill { border-bottom-color: " + pt.accentColor + " !important; }");
        cssRules.push(".pibi-cat-card:hover .pibi-cat-circle { border-color: " + pt.accentColor + " !important; }");
        cssRules.push(".pibi-cat-card:hover .pibi-cat-pill { border-color: " + pt.accentColor + " !important; background: color-mix(in srgb, " + pt.accentColor + " 14%, #FFFFFF) !important; }");
        cssRules.push(".product-card { border-color: color-mix(in srgb, " + pt.accentColor + " 45%, #FFFFFF) !important; }");
        cssRules.push(".product-card:hover { border-color: " + pt.accentColor + " !important; }");
      }
      if (!customStyleEl) {
        customStyleEl = document.createElement("style");
        customStyleEl.id = styleId;
        document.head.appendChild(customStyleEl);
      }
      customStyleEl.textContent = cssRules.join("\n");
    } else if (customStyleEl) {
      customStyleEl.remove();
    }

    if (!pt || pt.bgType === "default") {
      document.body.style.removeProperty("background");
      document.body.style.removeProperty("background-size");
      document.body.style.removeProperty("background-attachment");
      var defNb = document.getElementById("pibiNetworkThemeStyle");
      if (defNb) defNb.remove();
      return;
    }
    var nbBgRule = "";
    if (pt.bgType === "image" && pt.bgImageUrl) {
      nbBgRule = 'background: url("' + esc(pt.bgImageUrl) + '") center/cover no-repeat !important;';
      document.body.style.setProperty(
        "background",
        'url("' + esc(pt.bgImageUrl) + '") center/cover fixed no-repeat',
        "important"
      );
      document.body.style.setProperty("background-size", "cover", "important");
      document.body.style.setProperty("background-attachment", "fixed", "important");
    } else if (pt.bgType === "color" && pt.bgColor) {
      nbBgRule = "background: " + pt.bgColor + " !important;";
      document.body.style.setProperty("background", pt.bgColor, "important");
    } else if (pt.bgType === "gradient") {
      var gradVal = "linear-gradient(180deg, " + (pt.bgColor || "#F4FCEB") + " 0%, " + (pt.bgGradientEnd || "#E6F6D5") + " 100%)";
      nbBgRule = "background: " + gradVal + " !important;";
      document.body.style.setProperty(
        "background",
        gradVal,
        "important"
      );
      document.body.style.setProperty("background-attachment", "fixed", "important");
    }
    var nbStyleEl = document.getElementById("pibiNetworkThemeStyle");
    if (!nbStyleEl) {
      nbStyleEl = document.createElement("style");
      nbStyleEl.id = "pibiNetworkThemeStyle";
      document.head.appendChild(nbStyleEl);
    }
    nbStyleEl.textContent =
      ".ulavan-network-banner{" + nbBgRule + "}" +
      (pt.headingColor ? ".ulavan-network-title,.ulavan-sellers-head,.ulavan-trending-copy h4{color:" + pt.headingColor + "!important;}" : "") +
      (pt.accentColor ? ".ulavan-sellers-bar{background:" + pt.accentColor + "!important;}.ulavan-seller-rate{background:" + pt.accentColor + "!important;}" : "");
  };

  var origRenderFn = window.render;
  window.render = function () {
    window.card = renderPibiLiveProductCard;
    ensureFeaturedGridCss();
    if (typeof origRenderFn === "function") origRenderFn.apply(this, arguments);
    applyBuyerPageTheme();
    if (S.page === "home" && S._hydrated) {
      var vRoot = document.getElementById("v");
      var heroEl = vRoot ? vRoot.querySelector(".hero") : null;
      if (heroEl && !heroEl.getAttribute("data-pibi-hero")) {
        var curSlide = window.__PIBI_HERO_IDX__ || 0;
        var curveSvg =
          '<svg class="hero-curve" viewBox="0 0 80 400" preserveAspectRatio="none" aria-hidden="true">' +
            '<path d="M0,0 L48,0 C12,120 12,280 48,400 L0,400 Z" fill="#F5FAF2"/>' +
            '<path d="M48,0 C12,120 12,280 48,400 L64,400 C28,280 28,120 64,0 Z" fill="#77C139"/>' +
          '</svg>';
        var heroWrap = document.createElement("section");
        heroWrap.className = "hero-section";
        heroWrap.setAttribute("data-pibi-hero", "1");
        var defSlides = window.__LIVE_DEFAULT_SLIDES__ || {};
        var renderDefMedia = function (slot, fallbackSrc, altTxt) {
          var custom = defSlides[String(slot)];
          var url = (custom && custom.sideMediaUrl) || fallbackSrc;
          var isVid = custom && (custom.sideMediaType === "video" || /\.(mp4|webm|mov)(\?.*)?$/i.test(String(url)));
          if (isVid) {
            return '<video class="hero-img" src="' + esc(url) + '" autoplay loop muted playsinline></video>';
          }
          return '<img class="hero-img" src="' + esc(url) + '" alt="' + esc(altTxt) + '" />';
        };
        var defVal = function (slot, field, fallback) {
          var custom = defSlides[String(slot)];
          return (custom && custom[field]) ? custom[field] : fallback;
        };
        var slideHtmlMap = {};
        slideHtmlMap["default:1"] =
          '<div class="hero-slide">' +
            '<div class="hero-content">' +
              '<span class="hero-eyebrow">' + esc(defVal(1, "eyebrow", "Centralized Agricultural Marketplace")) + '</span>' +
              '<h1 class="hero-title">' + esc(defVal(1, "title", "Farm-Fresh Produce. Direct From Producers.")) + '</h1>' +
              '<p class="hero-subtitle">' + esc(defVal(1, "subtitle", "Discover verified agricultural produce and certified organic products with transparent origin, quality grade, and MOQ.")) + '</p>' +
              '<div class="hero-actions">' +
                '<button type="button" class="btn-primary-green" onclick="window.__filterHeroCat(\'agri\')">' + esc(defVal(1, "ctaText", "Agricultural Products →")) + '</button>' +
                '<button type="button" class="hero-link hero-link-btn" onclick="window.__filterHeroCat(\'organic\')">Organic Products ›</button>' +
              '</div>' +
            '</div>' +
            '<div class="hero-media">' + curveSvg +
              renderDefMedia(1, "/images/pibi/hero-1.jpg", "Farm-Fresh Produce") +
              '<div class="hero-badge">' + esc(defVal(1, "badgeText", "Origin & Grade Verified")) + '</div>' +
            '</div>' +
          '</div>';
        slideHtmlMap["default:2"] =
          '<div class="hero-slide">' +
            '<div class="hero-content">' +
              '<span class="hero-eyebrow">' + esc(defVal(2, "eyebrow", "Raw Materials & Derived Ingredients")) + '</span>' +
              '<h2 class="hero-title">' + esc(defVal(2, "title", "Source Raw Materials. Power Your Production.")) + '</h2>' +
              '<p class="hero-subtitle">' + esc(defVal(2, "subtitle", "Find graded grains, flours, spices, starches, and natural ingredients for food processing, baking, and manufacturing.")) + '</p>' +
              '<div class="hero-actions">' +
                '<button type="button" class="btn-primary-green" onclick="window.__filterHeroCat(\'raw\')">' + esc(defVal(2, "ctaText", "Raw Materials →")) + '</button>' +
                '<button type="button" class="hero-link hero-link-btn" onclick="window.__filterHeroCat(\'derived\')">Derived Ingredients ›</button>' +
              '</div>' +
            '</div>' +
            '<div class="hero-media">' + curveSvg +
              renderDefMedia(2, "/images/pibi/hero-2.jpg", "Source Raw Materials") +
              '<div class="hero-badge">' + esc(defVal(2, "badgeText", "For Processing & Baking")) + '</div>' +
            '</div>' +
          '</div>';
        slideHtmlMap["default:3"] =
          '<div class="hero-slide">' +
            '<div class="hero-content">' +
              '<span class="hero-eyebrow">' + esc(defVal(3, "eyebrow", "Value-Added & Direct Connections")) + '</span>' +
              '<h2 class="hero-title">' + esc(defVal(3, "title", "Value-Added Products. Connect With Sellers.")) + '</h2>' +
              '<p class="hero-subtitle">' + esc(defVal(3, "subtitle", "Explore millet-based foods, cold-pressed oils, and FSSAI-certified finished goods—evaluate specs and approach Sellers directly.")) + '</p>' +
              '<div class="hero-actions">' +
                '<button type="button" class="btn-primary-green" onclick="window.__filterHeroCat(\'value\')">' + esc(defVal(3, "ctaText", "Value-Added Products →")) + '</button>' +
                '<button type="button" class="hero-link hero-link-btn" onclick="go(\'access\')">Buyer Access Plan ›</button>' +
              '</div>' +
            '</div>' +
            '<div class="hero-media">' + curveSvg +
              renderDefMedia(3, "/images/pibi/hero-3.jpg", "Value-Added Products") +
              '<div class="hero-badge">' + esc(defVal(3, "badgeText", "Direct Buyer-Seller Connect")) + '</div>' +
            '</div>' +
          '</div>';
        var extraBanners = Array.isArray(window.__LIVE_HERO_BANNERS__) ? window.__LIVE_HERO_BANNERS__ : [];
        var allKeys = ["default:1", "default:2", "default:3"];
        window.__onHeroBgSmartLoad = function (imgEl, fitMode) {
          if (!imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return;
          var ratio = imgEl.naturalWidth / imgEl.naturalHeight;
          var useContain = fitMode === "contain" || (fitMode === "auto" && ratio < 2.2);
          imgEl.style.objectFit = useContain ? "contain" : "cover";
          var blurEl = imgEl.previousElementSibling;
          if (blurEl && blurEl.classList && blurEl.classList.contains("hero-bg-blur")) {
            blurEl.style.display = useContain ? "block" : "none";
          }
        };
        extraBanners.forEach(function (b) {
          var isBgVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(String(b.bgImageUrl || ""));
          var safeBg = esc(window.safeUrl ? window.safeUrl(b.bgImageUrl) : b.bgImageUrl);
          var bgFitMode = (b.bgFit === "cover" || b.bgFit === "contain") ? b.bgFit : "auto";
          var bgPos = (b.bgPosition === "top" || b.bgPosition === "bottom") ? b.bgPosition : "center";
          var bgStyle = 'background:linear-gradient(120deg,#1a4d2b 0%,#0f2e19 100%);';
          var bgVideoHtml = "";
          if (safeBg && isBgVideo) {
            bgVideoHtml = '<video class="hero-bg-video" src="' + safeBg + '" autoplay loop muted playsinline></video>';
          } else if (safeBg) {
            var initFit = bgFitMode === "contain" ? "contain" : "cover";
            var initBlurDisp = bgFitMode === "contain" ? "block" : "none";
            bgVideoHtml =
              '<img class="hero-bg-blur" src="' + safeBg + '" alt="" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(20px) brightness(0.75);transform:scale(1.14);z-index:0;pointer-events:none;display:' + initBlurDisp + '" />' +
              '<img class="hero-bg-fit" src="' + safeBg + '" alt="" aria-hidden="true" onload="window.__onHeroBgSmartLoad(this,\'' + bgFitMode + '\')" style="position:absolute;inset:0;width:100%;height:100%;object-fit:' + initFit + ';object-position:' + bgPos + ';z-index:0;pointer-events:none" />';
          }
          var txtCol = esc(b.textColor || "#FFFFFF");
          var catArg = String(b.ctaCategory || "").replace(/'/g, "\\'");
          var btnClick = catArg
            ? "window.__filterHeroCat('" + catArg + "')"
            : "go('discover')";
          var sideHtml = "";
          if (b.sideMediaUrl) {
            if (b.sideMediaType === "video" || /\.(mp4|webm|mov)(\?.*)?$/i.test(String(b.sideMediaUrl))) {
              sideHtml = '<div class="hero-media-custom"><video class="hero-side-media" src="' + esc(b.sideMediaUrl) + '" autoplay loop muted playsinline></video></div>';
            } else {
              sideHtml = '<div class="hero-media-custom"><img class="hero-side-media" src="' + esc(b.sideMediaUrl) + '" alt="' + esc(b.title || "Banner") + '" /></div>';
            }
          }
          var txtAlign = b.textAlign === "left" ? "left" : b.textAlign === "right" ? "right" : "center";
          var alignItems = b.textAlign === "left" ? "flex-start" : b.textAlign === "right" ? "flex-end" : "center";
          var rawTitle = String(b.title || "").trim();
          var titleParts = rawTitle ? rawTitle.split(/\s+/) : [];
          var titleHtml = titleParts.length > 1
            ? '<span class="hero-title-top">' + esc(titleParts[0]) + '</span>' +
              '<span class="hero-title-accent">' + esc(titleParts.slice(1).join(" ")) + '</span>'
            : '<span class="hero-title-accent">' + esc(rawTitle) + '</span>';
          var ctaLabel = String(b.ctaText || "Explore Now").trim();
          var bKey = "banner:" + b.id;
          allKeys.push(bKey);
          slideHtmlMap[bKey] =
            '<div class="hero-slide hero-slide-custom" style="' + bgStyle + '">' +
              bgVideoHtml +
              '<div class="hero-content hero-content-custom" style="text-align:' + txtAlign + ';align-items:' + alignItems + '">' +
                '<div class="hero-offer-badge">★ Celebration Offer ★</div>' +
                '<h2 class="hero-title hero-title-custom" style="color:' + txtCol + '">' + titleHtml + '</h2>' +
                (b.subtitle ? '<p class="hero-subtitle hero-subtitle-custom" style="color:' + txtCol + ';opacity:0.95">' + esc(b.subtitle) + '</p>' : '') +
                '<div class="hero-actions">' +
                  '<button type="button" class="hero-cta-custom" onclick="' + btnClick + '">' + esc(ctaLabel) + (ctaLabel.indexOf("→") >= 0 ? "" : " →") + '</button>' +
                '</div>' +
              '</div>' +
              sideHtml +
            '</div>';
        });
        var savedOrder = window.__LIVE_PAGE_THEME__ && Array.isArray(window.__LIVE_PAGE_THEME__.slideOrder)
          ? window.__LIVE_PAGE_THEME__.slideOrder
          : [];
        var orderedKeys = [];
        var seenKeys = {};
        savedOrder.forEach(function (k) {
          if (slideHtmlMap[k] && !seenKeys[k]) {
            orderedKeys.push(k);
            seenKeys[k] = true;
          }
        });
        allKeys.forEach(function (k) {
          if (slideHtmlMap[k] && !seenKeys[k]) {
            orderedKeys.push(k);
            seenKeys[k] = true;
          }
        });
        var orderedSlidesHtml = orderedKeys.map(function (k) { return slideHtmlMap[k]; }).join("");
        heroWrap.innerHTML =
          '<div class="hero-carousel" onmouseenter="window.__PIBI_HERO_PAUSED__=true" onmouseleave="window.__PIBI_HERO_PAUSED__=false">' +
            '<div class="hero-track" id="pibiHeroTrack" style="transform:translateX(-' + (curSlide * 100) + '%)">' +
              orderedSlidesHtml +
            '</div>' +
            '<button type="button" class="hero-arrow hero-arrow-prev" aria-label="Previous slide" onclick="window.__setHeroSlide((window.__PIBI_HERO_IDX__||0)-1)">‹</button>' +
            '<button type="button" class="hero-arrow hero-arrow-next" aria-label="Next slide" onclick="window.__setHeroSlide((window.__PIBI_HERO_IDX__||0)+1)">›</button>' +
            '<div class="hero-dots" id="pibiHeroDots">' +
              (function () {
                var totalDots = orderedKeys.length;
                var dOut = "";
                for (var di = 0; di < totalDots; di++) {
                  dOut += '<button type="button" class="hero-dot ' + (curSlide === di ? "active" : "") + '" onclick="window.__setHeroSlide(' + di + ')" aria-label="Slide ' + (di + 1) + '"></button>';
                }
                return dOut;
              })() +
            '</div>' +
          '</div>';
        heroEl.replaceWith(heroWrap);
        var carouselEl = heroWrap.querySelector(".hero-carousel");
        if (carouselEl && !carouselEl.getAttribute("data-swipe-bound")) {
          carouselEl.setAttribute("data-swipe-bound", "1");
          var swipeStartX = 0;
          var swipeStartY = 0;
          var isDragging = false;

          carouselEl.addEventListener("touchstart", function (ev) {
            if (!ev.touches || !ev.touches[0]) return;
            swipeStartX = ev.touches[0].clientX;
            swipeStartY = ev.touches[0].clientY;
            window.__PIBI_HERO_PAUSED__ = true;
          }, { passive: true });

          carouselEl.addEventListener("touchend", function (ev) {
            if (!ev.changedTouches || !ev.changedTouches[0]) return;
            var dx = ev.changedTouches[0].clientX - swipeStartX;
            var dy = ev.changedTouches[0].clientY - swipeStartY;
            if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
              setHeroSlide((window.__PIBI_HERO_IDX__ || 0) + (dx < 0 ? 1 : -1));
            }
            window.__PIBI_HERO_PAUSED__ = false;
          }, { passive: true });

          carouselEl.addEventListener("mousedown", function (ev) {
            isDragging = true;
            swipeStartX = ev.clientX;
            window.__PIBI_HERO_PAUSED__ = true;
          });

          carouselEl.addEventListener("mouseup", function (ev) {
            if (!isDragging) return;
            isDragging = false;
            var dx = ev.clientX - swipeStartX;
            if (Math.abs(dx) > 40) {
              setHeroSlide((window.__PIBI_HERO_IDX__ || 0) + (dx < 0 ? 1 : -1));
            }
            window.__PIBI_HERO_PAUSED__ = false;
          });
        }
        startHeroAuto();
      }

      var catTrack = document.querySelector("#v .ct");
      if (catTrack && !catTrack.getAttribute("data-pibi-cats")) {
        catTrack.setAttribute("data-pibi-cats", "1");
        var allowedHomeCats = Array.isArray(window.__BUYER_HOME_CAT_NAMES__)
          ? window.__BUYER_HOME_CAT_NAMES__
          : [];
        var visibleHomeItems = CAT.map(function (c, i) {
          return { name: c, idx: i };
        }).filter(function (item) {
          return allowedHomeCats.indexOf(item.name) >= 0;
        });

        var catHead = catTrack.previousElementSibling;
        if (catHead && catHead.classList.contains("sx")) {
          var h3 = catHead.querySelector("h3");
          if (h3) h3.innerHTML = 'Trending on Ulavan Mart';
          var seeAll = catHead.querySelector("a");
          if (seeAll) seeAll.remove();
          var countTag = catHead.querySelector(".ulavan-cat-count");
          if (!countTag) {
            countTag = document.createElement("span");
            countTag.className = "ulavan-cat-count";
            countTag.style.cssText = "font-size:12px;font-weight:600;color:#64748b;";
            catHead.appendChild(countTag);
          }
          countTag.textContent = "Showing " + visibleHomeItems.length + " commodities";
          if (visibleHomeItems.length === 0) {
            catHead.style.display = "none";
          } else {
            catHead.style.display = "";
          }
        }

        if (!document.getElementById("ulavan-trending-grid-css")) {
          var stGrid = document.createElement("style");
          stGrid.id = "ulavan-trending-grid-css";
          stGrid.textContent =
            ".ulavan-trending-grid{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:14px!important;overflow:visible!important;width:100%!important;padding:0!important;transform:none!important;}" +
            "@media(max-width:1100px){.ulavan-trending-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;}}" +
            "@media(max-width:640px){.ulavan-trending-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;}}" +
            ".ulavan-trending-card{background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:18px 12px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;cursor:pointer;box-shadow:0 2px 8px rgba(15,23,42,0.03);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;}" +
            ".ulavan-trending-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(15,23,42,0.08);border-color:#bbf7d0;}" +
            ".ulavan-trending-circle{width:92px;height:92px;border-radius:999px;overflow:hidden;background:#f8fafc;border:1px solid #f1f5f9;flex-shrink:0;}" +
            "@media(max-width:640px){.ulavan-trending-circle{width:74px;height:74px;}}" +
            ".ulavan-trending-name{font-size:13px;font-weight:700;color:#111827;line-height:1.35;word-break:break-word;}" +
            "#pibiLiveHead{padding:0 22px!important;box-sizing:border-box!important;}" +
            ".ulavan-featured-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:16px!important;width:100%!important;padding:0 22px!important;box-sizing:border-box!important;}" +
            "@media(max-width:1024px){#pibiLiveHead{padding:0 16px!important;}.ulavan-featured-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;padding:0 16px!important;}}" +
            "@media(max-width:900px){#pibiLiveHead{padding:0!important;}.ulavan-featured-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;padding:0!important;}}" +
            ".ulavan-featured-card{background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;height:100%;cursor:pointer;box-shadow:0 2px 10px rgba(15,23,42,0.03);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;}" +
            ".ulavan-featured-card:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(15,23,42,0.08);border-color:#86efac;}" +
            ".ulavan-featured-img-wrap{position:relative;width:100%;height:190px;min-height:190px;max-height:190px;background:#f7faf6;padding:12px;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;}" +
            "@media(max-width:640px){.ulavan-featured-img-wrap{height:150px;min-height:150px;max-height:150px;padding:8px;}}" +
            ".ulavan-featured-img-wrap img{width:100%!important;height:100%!important;object-fit:contain!important;object-position:center!important;display:block!important;}" +
            ".ulavan-featured-badge{position:absolute;top:10px;left:10px;background:#68B82B;color:#ffffff;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:6px;line-height:1.2;z-index:2;}" +
            ".ulavan-featured-like{position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:999px;border:1px solid #e5e7eb;background:rgba(255,255,255,0.95);display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.08);z-index:2;}" +
            ".ulavan-featured-body{padding:14px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:5px;flex:1;}" +
            ".ulavan-featured-title{margin:0;font-size:15px;font-weight:800;color:#0B3C26;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}" +
            ".ulavan-featured-moq{font-size:12px;color:#64748b;font-weight:600;}" +
            ".ulavan-featured-seller-row{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;max-width:100%;}" +
            ".ulavan-featured-seller{display:inline-flex;align-items:center;justify-content:center;max-width:100%;padding:2px 10px;border-radius:999px;background:#eef7ee;border:1px solid #d1e7d3;color:#174B35;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
            ".ulavan-featured-review-pill{display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;border-radius:999px;background:#174B35;color:#ffffff;font-size:11px;font-weight:800;white-space:nowrap;}" +
            ".ulavan-featured-price{font-size:16px;font-weight:800;color:#111827;margin:4px 0 6px;}" +
            ".ulavan-featured-actions{margin-top:auto;width:100%;display:flex;align-items:center;gap:8px;}" +
            ".ulavan-featured-more-btn{flex:1;padding:9px 14px;border-radius:10px;border:0;background:#114B35;color:#ffffff;font-size:12.5px;font-weight:700;cursor:pointer;transition:background .15s ease,color .15s ease;}" +
            ".ulavan-featured-more-btn:hover,.ulavan-featured-card:hover .ulavan-featured-more-btn{background:#C5F340;color:#0B3C26;}" +
            ".ulavan-featured-tick-box{width:38px;height:36px;border-radius:10px;border:1px solid #C5E3B8;background:#EEF7EA;color:#174B35;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:transform .15s ease,background .15s ease,border-color .15s ease;}" +
            ".ulavan-featured-tick-box.saved{border-color:#C5F340;background:#C5F340;}" +
            ".ulavan-featured-tick-box:hover{background:#C5F340;border-color:#C5F340;transform:scale(1.04);}" +
            ".ulavan-network-banner{margin:22px 0 20px;width:100%;box-sizing:border-box;border-radius:22px;padding:24px;background:#ffffff;color:#111827;border:1px solid #e2e8f0;box-shadow:0 10px 26px rgba(15,23,42,0.06);overflow:hidden;position:relative;}" +
            ".ulavan-network-top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px;}" +
            ".ulavan-network-title{margin:0;font-size:22px;font-weight:800;color:#111827;letter-spacing:-0.015em;line-height:1.25;}" +
            ".ulavan-network-sub{margin:6px 0 0;max-width:640px;font-size:13px;line-height:1.5;color:#475569;}" +
            ".ulavan-yellow-cta{display:inline-flex;align-items:center;gap:6px;padding:10px 18px;border-radius:999px;background:#facc15;color:#111827;font-size:12.5px;font-weight:800;border:0;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.10);transition:transform .15s,background .15s;flex-shrink:0;}" +
            ".ulavan-yellow-cta:hover{background:#eab308;transform:translateY(-1px);}" +
            ".ulavan-network-body{display:grid;grid-template-columns:1.6fr 1fr;gap:22px;align-items:stretch;}" +
            ".ulavan-sellers-head{display:flex;align-items:center;gap:8px;margin-bottom:12px;font-size:15px;font-weight:800;color:#111827;}" +
            ".ulavan-sellers-bar{width:3.5px;height:16px;border-radius:999px;background:#facc15;display:inline-block;}" +
            ".ulavan-sellers-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;}" +
            ".ulavan-seller-card{background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:12px;color:#111827;display:flex;flex-direction:column;gap:8px;cursor:pointer;box-shadow:0 4px 12px rgba(15,23,42,0.06);transition:transform .18s,box-shadow .18s;min-width:0;}" +
            ".ulavan-seller-card:hover{transform:translateY(-3px);box-shadow:0 12px 24px rgba(15,23,42,0.12);}" +
            ".ulavan-seller-name{font-size:13.5px;font-weight:800;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
            ".ulavan-seller-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}" +
            ".ulavan-seller-rate{background:#0b5d29;color:#ffffff;font-size:10.5px;font-weight:800;padding:2px 6px;border-radius:5px;}" +
            ".ulavan-seller-count{font-size:11px;font-weight:600;color:#64748b;}" +
            ".ulavan-seller-imgbox{width:100%;height:145px;border-radius:12px;background:#f8fafc;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:4px;}" +
            ".ulavan-seller-imgbox img{width:100%;height:100%;object-fit:contain;border-radius:8px;display:block;}" +
            ".ulavan-trending-panel{background:rgba(248,250,252,0.92);border:1px solid #e2e8f0;border-radius:18px;padding:18px;display:grid;grid-template-columns:1fr 165px;gap:14px;align-items:center;}" +
            ".ulavan-trending-copy h4{margin:0 0 8px;font-size:19px;font-weight:800;color:#111827;}" +
            ".ulavan-trending-copy p{margin:0 0 14px;font-size:12.5px;line-height:1.45;color:#475569;}" +
            ".ulavan-trending-stage{position:relative;width:165px;height:185px;border-radius:16px;background:#ffffff;padding:6px;box-shadow:0 10px 24px rgba(0,0,0,0.22);cursor:pointer;display:flex;flex-direction:column;}" +
            ".ulavan-trending-stage img{width:100%;height:132px;object-fit:contain;border-radius:10px;background:#f8fafc;}" +
            ".ulavan-trending-stage-cap{padding:5px 4px 2px;font-size:11px;font-weight:800;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;}" +
            ".ulavan-trending-stage-views{font-size:10px;font-weight:700;color:#15803d;text-align:center;}" +
            ".ulavan-car-arrow{position:absolute;top:50%;transform:translateY(-50%);width:28px;height:28px;border-radius:999px;background:#ffffff;border:1px solid #e2e8f0;color:#111827;font-size:16px;font-weight:800;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,0.18);z-index:2;}" +
            ".ulavan-car-arrow.prev{left:-12px;}" +
            ".ulavan-car-arrow.next{right:-12px;}" +
            "@media(max-width:1024px){.ulavan-network-body{grid-template-columns:1fr;}}" +
            "@media(max-width:640px){" +
              "html,body,#v{max-width:100%!important;overflow-x:hidden!important;box-sizing:border-box!important;}" +
              ".sx{flex-wrap:wrap!important;gap:6px!important;max-width:100%!important;}" +
              ".sx h3{font-size:16px!important;}" +
              ".ulavan-trending-grid,.ulavan-featured-grid,.ulavan-network-banner{max-width:100%!important;box-sizing:border-box!important;min-width:0!important;}" +
              ".ulavan-network-banner{padding:16px 14px!important;border-radius:18px!important;margin:16px 0!important;}" +
              ".ulavan-sellers-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;}" +
              ".ulavan-seller-imgbox{height:110px!important;}" +
              ".ulavan-trending-panel{grid-template-columns:1fr!important;padding:14px!important;gap:12px!important;}" +
              ".ulavan-trending-stage{width:100%!important;max-width:210px!important;margin:0 auto!important;height:185px!important;}" +
              ".ulavan-trending-card,.ulavan-featured-card{min-width:0!important;box-sizing:border-box!important;}" +
              ".ulavan-trending-card{padding:12px 8px!important;gap:8px!important;border-radius:14px!important;}" +
              ".ulavan-trending-name{font-size:12px!important;}" +
              ".ulavan-featured-body{padding:10px!important;gap:4px!important;}" +
              ".ulavan-featured-title{font-size:12.5px!important;min-height:32px!important;}" +
              ".ulavan-featured-price{font-size:14px!important;}" +
              ".ulavan-featured-moq{font-size:11px!important;}" +
            "}";
          document.head.appendChild(stGrid);
        }

        catTrack.className = "ct ulavan-trending-grid";
        catTrack.innerHTML = visibleHomeItems.map(function (item) {
          var c = item.name;
          var i = item.idx;
          var thumbSrc = catImgForName(c, i);
          return (
            '<div class="ulavan-trending-card" onclick="S.fl={cat:[CAT[' + i + ']]};go(\'discover\')">' +
              '<div class="ulavan-trending-circle"><img src="' + esc(thumbSrc) + '" alt="' + esc(c) + '" style="width:100%;height:100%;object-fit:cover;" /></div>' +
              '<div class="ulavan-trending-name">' + esc(c) + '</div>' +
            '</div>'
          );
        }).join("");
        catTrack.style.display = visibleHomeItems.length === 0 ? "none" : "";
      }

      if (vRoot && catTrack && !vRoot.querySelector(".pibi-products-grid")) {
        var catAnchor = catTrack.closest(".cat-marquee-wrap") || catTrack;
        while (catAnchor.nextSibling) {
          catAnchor.nextSibling.remove();
        }
        if (P.length > 0) {
          var viewsMap = window.__PROD_VIEWS__ || {};
          var rtMap = window.__LIVE_RT__ || {};

          // 1. Trending Products (ranked by viewsCount desc, then reviewCount desc)
          var topProducts = P.slice()
            .sort(function (a, b) {
              var va = Number(viewsMap[a[0]] || 0);
              var vb = Number(viewsMap[b[0]] || 0);
              if (vb !== va) return vb - va;
              var ra = (rtMap[a[0]] && rtMap[a[0]][1]) || 0;
              var rb = (rtMap[b[0]] && rtMap[b[0]][1]) || 0;
              return rb - ra;
            })
            .slice(0, 6);

          // 2. Top Selling Sellers (ranked by total reviews desc, then average rating desc)
          var sellerAgg = {};
          P.forEach(function (prod) {
            var sid = String(prod[3] || "");
            if (!sid) return;
            var sInfo = (typeof SEL !== "undefined" && SEL[sid]) || ["Verified Seller", "Seller", "India"];
            var rt = rtMap[prod[0]] || (typeof RT !== "undefined" && RT[prod[0]]) || [0, 0];
            var rAvg = Number(rt[0] || 0);
            var rCnt = Number(rt[1] || 0);
            var vCnt = Number(viewsMap[prod[0]] || 0);
            var catName = CAT[prod[2]] || "Agricultural Products";
            var pImg = IMG[prod[0]] || catImgForName(catName, prod[2] || 0);
            if (!sellerAgg[sid]) {
              sellerAgg[sid] = {
                sid: sid,
                name: sInfo[0] || "Verified Seller",
                district: sInfo[2] || "India",
                totalReviews: 0,
                ratingSum: 0,
                productCount: 0,
                totalViews: 0,
                thumb: pImg,
              };
            }
            sellerAgg[sid].totalReviews += rCnt;
            sellerAgg[sid].ratingSum += rAvg * rCnt;
            sellerAgg[sid].productCount += 1;
            sellerAgg[sid].totalViews += vCnt;
          });
          var topSellers = Object.keys(sellerAgg)
            .map(function (k) {
              var s = sellerAgg[k];
              s.avgRating = s.totalReviews > 0 ? Number((s.ratingSum / s.totalReviews).toFixed(1)) : 0;
              return s;
            })
            .sort(function (a, b) {
              if (b.totalReviews !== a.totalReviews) return b.totalReviews - a.totalReviews;
              if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
              return b.totalViews - a.totalViews;
            })
            .slice(0, 3);

          var topSellersCardsHtml = topSellers.map(function (s) {
            var safeSid = String(s.sid).replace(/'/g, "\\'");
            return (
              '<div class="ulavan-seller-card" onclick="window.__openSellerProductsPage && window.__openSellerProductsPage(\'' + safeSid + '\')">' +
                '<div class="ulavan-seller-name">' + esc(s.name) + '</div>' +
                '<div class="ulavan-seller-meta">' +
                  '<span class="ulavan-seller-rate">' + s.avgRating.toFixed(1) + '★</span>' +
                  '<span class="ulavan-seller-count">' + s.productCount + ' Products</span>' +
                '</div>' +
                '<div class="ulavan-seller-imgbox">' +
                  '<img src="' + esc(s.thumb) + '" alt="' + esc(s.name) + '" />' +
                '</div>' +
              '</div>'
            );
          }).join("");

          var bannerEl = document.createElement("section");
          bannerEl.className = "ulavan-network-banner";
          window.__ULAVAN_TRENDING_IDX__ = 0;

          var getTrendingItem = function (idx) {
            var list = topProducts.length > 0 ? topProducts : P.slice(0, 1);
            var safeIdx = ((idx % list.length) + list.length) % list.length;
            var p = list[safeIdx];
            var catName = CAT[p[2]] || "Agricultural Products";
            return {
              id: p[0],
              name: p[1],
              thumb: IMG[p[0]] || catImgForName(catName, p[2] || 0),
              views: Number(viewsMap[p[0]] || 0),
            };
          };

          var firstItem = getTrendingItem(0);
          bannerEl.innerHTML =
            '<div class="ulavan-network-top">' +
              '<div>' +
                '<h3 class="ulavan-network-title">Trusted Sellers &amp; Direct Bulk Buyers Network</h3>' +
                '<p class="ulavan-network-sub">Connect directly with verified FPOs, spice mills, and agro-manufacturers for transparent wholesale pricing and reliable pan-India bulk supply.</p>' +
              '</div>' +
              '<button type="button" class="ulavan-yellow-cta" onclick="go(\'discover\')">Explore Now →</button>' +
            '</div>' +
            '<div class="ulavan-network-body">' +
              '<div>' +
                '<div class="ulavan-sellers-head"><span class="ulavan-sellers-bar"></span><span>Top Selling Sellers</span></div>' +
                '<div class="ulavan-sellers-grid">' + topSellersCardsHtml + '</div>' +
              '</div>' +
              '<div class="ulavan-trending-panel">' +
                '<div class="ulavan-trending-copy">' +
                  '<h4>Trending Products</h4>' +
                  '<p>Most requested wholesale supplies by verified B2B buyers.</p>' +
                  '<button type="button" class="ulavan-yellow-cta" onclick="go(\'discover\')">View More →</button>' +
                '</div>' +
                '<div class="ulavan-trending-stage" id="ulavanTrendingStage">' +
                  '<button type="button" class="ulavan-car-arrow prev" id="ulavanTrendPrev" aria-label="Previous trending product">‹</button>' +
                  '<img id="ulavanTrendImg" src="' + esc(firstItem.thumb) + '" alt="' + esc(firstItem.name) + '" />' +
                  '<div class="ulavan-trending-stage-cap" id="ulavanTrendName">' + esc(firstItem.name) + '</div>' +
                  '<div class="ulavan-trending-stage-views" id="ulavanTrendViews">👁 ' + firstItem.views + ' views</div>' +
                  '<button type="button" class="ulavan-car-arrow next" id="ulavanTrendNext" aria-label="Next trending product">›</button>' +
                '</div>' +
              '</div>' +
            '</div>';

          vRoot.appendChild(bannerEl);

          var updateTrendingSlide = function (delta) {
            window.__ULAVAN_TRENDING_IDX__ = (window.__ULAVAN_TRENDING_IDX__ || 0) + delta;
            var item = getTrendingItem(window.__ULAVAN_TRENDING_IDX__);
            var imgEl = document.getElementById("ulavanTrendImg");
            var nameEl = document.getElementById("ulavanTrendName");
            var viewsEl = document.getElementById("ulavanTrendViews");
            if (imgEl) { imgEl.src = item.thumb; imgEl.alt = item.name; }
            if (nameEl) nameEl.textContent = item.name;
            if (viewsEl) viewsEl.textContent = "👁 " + item.views + " views";
          };
          var prevEl = document.getElementById("ulavanTrendPrev");
          var nextEl = document.getElementById("ulavanTrendNext");
          var stageEl = document.getElementById("ulavanTrendingStage");
          if (prevEl) prevEl.onclick = function (e) { e.stopPropagation(); updateTrendingSlide(-1); };
          if (nextEl) nextEl.onclick = function (e) { e.stopPropagation(); updateTrendingSlide(1); };
          if (stageEl) {
            stageEl.onclick = function () {
              var item = getTrendingItem(window.__ULAVAN_TRENDING_IDX__ || 0);
              if (item && item.id) view(item.id);
            };
          }

          var qInput = document.getElementById("q");
          var liveTerm = (qInput && qInput.value ? qInput.value : "").trim().toLowerCase();
          var filteredHomeProds = liveTerm
            ? P.filter(function (row) {
                var sn = (typeof SEL !== "undefined" && SEL[row[3]] && SEL[row[3]][0]) || "";
                var cn = (typeof CAT !== "undefined" && CAT[row[2]]) || "";
                return (
                  String(row[1] || "").toLowerCase().indexOf(liveTerm) >= 0 ||
                  String(sn).toLowerCase().indexOf(liveTerm) >= 0 ||
                  String(cn).toLowerCase().indexOf(liveTerm) >= 0 ||
                  String(row[4] || "").toLowerCase().indexOf(liveTerm) >= 0
                );
              })
            : P;

          var liveHead = document.createElement("div");
          liveHead.id = "pibiLiveHead";
          liveHead.className = "sx";
          liveHead.innerHTML = liveTerm
            ? '<h3>🌿 Search Results for "' + esc(qInput.value.trim()) + '" (' + filteredHomeProds.length + ')</h3><a onclick="var q=document.getElementById(\'q\');if(q){q.value=\'\';}if(document.getElementById(\'sb\')){document.getElementById(\'sb\').classList.remove(\'hasq\');}render()">Clear search ✕</a>'
            : '<h3>🌿 Featured Products (' + P.length + ')</h3><a onclick="go(\'discover\')">Discover all →</a>';
          vRoot.appendChild(liveHead);

          var sortByRating = function (arr) {
            return arr.slice().sort(function (a, b) {
              var ra = (window.__LIVE_RT__ && window.__LIVE_RT__[a[0]]) || (typeof RT !== "undefined" && RT[a[0]]) || [0, 0];
              var rb = (window.__LIVE_RT__ && window.__LIVE_RT__[b[0]]) || (typeof RT !== "undefined" && RT[b[0]]) || [0, 0];
              var hasA = Number(ra[1] || 0) > 0 ? 1 : 0;
              var hasB = Number(rb[1] || 0) > 0 ? 1 : 0;
              if (hasB !== hasA) return hasB - hasA;
              var avgDiff = Number(rb[0] || 0) - Number(ra[0] || 0);
              if (avgDiff !== 0) return avgDiff;
              return Number(rb[1] || 0) - Number(ra[1] || 0);
            });
          };
          var liveGrid = document.createElement("div");
          liveGrid.id = "pibiSellerGrid";
          liveGrid.className = "ulavan-featured-grid";
          liveGrid.innerHTML = filteredHomeProds.length > 0
            ? sortByRating(filteredHomeProds).map(renderPibiLiveProductCard).join("")
            : '<div style="grid-column:1/-1;padding:28px;text-align:center;background:#fff;border:1px solid #D6E8CA;border-radius:16px;color:#586B5E;font-size:13px">No products matched "' + esc(qInput ? qInput.value.trim() : "") + '".</div>';
          vRoot.appendChild(liveGrid);

          window.__updateHomeSearchGrid = function (rawTerm) {
            var t = String(rawTerm || "").trim().toLowerCase();
            var list = t
              ? P.filter(function (row) {
                  var sn = (typeof SEL !== "undefined" && SEL[row[3]] && SEL[row[3]][0]) || "";
                  var cn = (typeof CAT !== "undefined" && CAT[row[2]]) || "";
                  return (
                    String(row[1] || "").toLowerCase().indexOf(t) >= 0 ||
                    String(sn).toLowerCase().indexOf(t) >= 0 ||
                    String(cn).toLowerCase().indexOf(t) >= 0 ||
                    String(row[4] || "").toLowerCase().indexOf(t) >= 0
                  );
                })
              : P;
            var lh = document.getElementById("pibiLiveHead");
            var lg = document.getElementById("pibiSellerGrid");
            if (lh) {
              lh.innerHTML = t
                ? '<h3>🌿 Search Results for "' + esc(rawTerm.trim()) + '" (' + list.length + ')</h3><a onclick="var q=document.getElementById(\'q\');if(q){q.value=\'\';}if(document.getElementById(\'sb\')){document.getElementById(\'sb\').classList.remove(\'hasq\');}if(window.__updateHomeSearchGrid)window.__updateHomeSearchGrid(\'\');">Clear search ✕</a>'
                : '<h3>🌿 Featured Products (' + P.length + ')</h3><a onclick="go(\'discover\')">Discover all →</a>';
            }
            if (lg) {
              lg.innerHTML = list.length > 0
                ? sortByRating(list).map(renderPibiLiveProductCard).join("")
                : '<div style="grid-column:1/-1;padding:28px;text-align:center;background:#fff;border:1px solid #D6E8CA;border-radius:16px;color:#586B5E;font-size:13px">No products matched "' + esc(rawTerm.trim()) + '".</div>';
            }
          };

          if (!window.__PIBI_SEARCH_DELEGATED__) {
            window.__PIBI_SEARCH_DELEGATED__ = true;
            document.addEventListener("click", function (ev) {
              var sbxHit = ev.target && ev.target.closest ? ev.target.closest("#hd .sbx, #hd #q") : null;
              if (!sbxHit) return;
              if (ev.target.closest && ev.target.closest("#hd .sbx .x")) return;
              if (window.__BUYER_PRE_ONBOARD_ONLY__) return;
              if (S.page !== "discover") {
                go("discover");
                setTimeout(function () {
                  var qEl = document.getElementById("q");
                  if (qEl && document.activeElement !== qEl) qEl.focus();
                }, 0);
              }
            });
            document.addEventListener("input", function (ev) {
              if (!ev.target || ev.target.id !== "q") return;
              var sbEl = document.getElementById("sb");
              if (sbEl) sbEl.classList.toggle("hasq", Boolean(ev.target.value));
              if (typeof window.__updateHomeSearchGrid === "function" && S.page === "home") {
                window.__updateHomeSearchGrid(ev.target.value);
              } else if (S.page === "discover" && typeof window.render === "function") {
                window.render();
              }
            });
            document.addEventListener("keydown", function (ev) {
              if (!ev.target || ev.target.id !== "q") return;
              if (ev.key === "Enter") {
                ev.preventDefault();
                if (typeof window.srch === "function") {
                  window.srch(ev.target.value);
                }
              }
            });
          }
        }
      }
    }
    if (S.page === "product" && S._hydrated && S.pid) {
      var trackedPid = String(S.pid);
      if (trackedPid.indexOf("enq_") !== 0) {
        var bridge = window.__BUYER_BACKEND__ || B;
        var sessUser =
          bridge && typeof bridge.getSessionUser === "function"
            ? bridge.getSessionUser()
            : null;
        var viewerUid =
          (S.userProfile && S.userProfile.user && S.userProfile.user.id) ||
          (S.userProfile && (S.userProfile.id || S.userProfile.userId)) ||
          (sessUser && (sessUser.id || sessUser.userId)) ||
          "anon";
        var trackKey = String(viewerUid) + ":" + trackedPid;
        if (window.__LAST_TRACKED_VIEW_KEY__ !== trackKey) {
          window.__LAST_TRACKED_VIEW_KEY__ = trackKey;
          window.__PROD_VIEWS__ = window.__PROD_VIEWS__ || {};
          if (bridge && typeof bridge.trackProductView === "function") {
            bridge
              .trackProductView(trackedPid)
              .then(function (res) {
                var count =
                  res &&
                  (res.viewsCount != null
                    ? res.viewsCount
                    : res.raw && res.raw.viewsCount);
                if (count != null) {
                  window.__PROD_VIEWS__[trackedPid] = Number(count);
                }
              })
              .catch(function () {});
          }
        }
      }
      window.zm = function () {};
      window.zo = function () {};
      var azgEl = document.querySelector("#v .azg");
      if (azgEl && !azgEl.getAttribute("data-pibi-gal")) {
        azgEl.setAttribute("data-pibi-gal", "1");
        var azmEl = azgEl.querySelector(".azm");
        var aztEl = azgEl.querySelector(".azt");
        if (azmEl) {
          azmEl.removeAttribute("onmousemove");
          azmEl.removeAttribute("onmouseleave");
          azmEl.onclick = function (e) { e.stopPropagation(); };
        }
        var pImgs = (window.__PROD_IMAGES__ && window.__PROD_IMAGES__[S.pid]) || [];
        if (pImgs.length === 0 && IMG[S.pid]) pImgs = [IMG[S.pid]];
        if (aztEl) {
          if (pImgs.length > 1) {
            aztEl.innerHTML = pImgs.map(function (u, idx) {
              return (
                '<div class="' + (idx === 0 ? "on" : "") + '" onclick="window.__selectProdImg(\'' + String(S.pid).replace(/'/g, "\\'") + '\',' + idx + ',this)">' +
                  '<img src="' + esc(u) + '" alt="Product photo ' + (idx + 1) + '" style="width:100%;height:100%;object-fit:cover" />' +
                '</div>'
              );
            }).join("");
            aztEl.style.display = "flex";
          } else {
            aztEl.style.display = "none";
          }
        }
      }
      var azbEl = document.querySelector("#v .azb");
      var azcEl = document.querySelector("#v .azc");
      var rvAnchor = document.getElementById("rv") || document.querySelector("#v .rvg");
      if (azbEl && rvAnchor && !document.getElementById("pibiMovedSimilar")) {
        var simCard = Array.prototype.find.call(azbEl.querySelectorAll(".azbx"), function (el) {
          return Boolean(el.querySelector(".azr")) || /Similar products/i.test(el.textContent || "");
        });
        if (simCard) {
          simCard.id = "pibiMovedSimilar";
          simCard.classList.add("pibi-similar-below");
          rvAnchor.insertAdjacentElement("afterend", simCard);
        }
      }
      if (azbEl && azcEl && !document.getElementById("pibiMergedActionBox")) {
        var actionBox = azbEl.querySelector(".azbx");
        var azEl = document.querySelector("#v .az");
        var azgNode = document.querySelector("#v .azg");
        if (actionBox) {
          actionBox.id = "pibiMergedActionBox";
          actionBox.classList.add("pibi-merged-action-box");
          var dupTable = actionBox.querySelector("table");
          if (dupTable) dupTable.style.display = "none";
          if (azEl && azgNode) {
            var leftCol = document.getElementById("pibiAzLeftCol");
            if (!leftCol) {
              leftCol = document.createElement("div");
              leftCol.id = "pibiAzLeftCol";
              leftCol.className = "pibi-az-left";
              azEl.insertBefore(leftCol, azgNode);
              leftCol.appendChild(azgNode);
            }
            leftCol.appendChild(actionBox);
          } else {
            var azoEl = azcEl.querySelector(".azo");
            if (azoEl) {
              azoEl.insertAdjacentElement("beforebegin", actionBox);
            } else {
              azcEl.appendChild(actionBox);
            }
          }
          azbEl.classList.add("pibi-merged-hidden");
          azbEl.style.display = "none";
        }
      }
      var rvNode = document.getElementById("rv");
      if (rvNode && rvNode.getAttribute("data-live-pid") !== String(S.pid)) {
        window.__renderLiveReviews(S.pid);
      }
    }
    if (S.page === "discover" && S._hydrated) {
      var avDetails = Array.prototype.find.call(document.querySelectorAll("#v .fside > details"), function (d) {
        var sum = d.querySelector("summary");
        return sum && /^Availability\b/i.test((sum.textContent || "").trim());
      });
      if (avDetails) {
        var avBx = avDetails.querySelector(".bx");
        if (avBx) {
          var qVal = ($("#q") && $("#q").value ? $("#q").value : "").toLowerCase();
          var activeAv = (S.fl && Array.isArray(S.fl.av)) ? S.fl.av : [];
          avBx.innerHTML = AV_OPTIONS.map(function (opt) {
            var count = P.filter(function (p) {
              var qOk = !qVal || (p[1] + (SEL[p[3]] ? SEL[p[3]][0] : "") + p[8] + " " + p[4] + " " + (window.FM ? FM[p[0]] || "" : "")).toLowerCase().indexOf(qVal) >= 0;
              var otherOk = GR.every(function (g) {
                if (g[0] === "av") return true;
                var vals = (S.fl && S.fl[g[0]]) || [];
                return !vals.length || vals.indexOf(g[2](p)) >= 0;
              });
              return qOk && otherOk && normalizeAvailability(p[7]) === opt;
            }).length;
            var isChk = activeAv.indexOf(opt) >= 0;
            var safeOpt = opt.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
            return '<label class=ck><input type=checkbox ' + (isChk ? "checked" : "") + ' onchange="tg(\'av\',\'' + safeOpt + '\')">' + esc(opt) + ' <small>(' + count + ')</small></label>';
          }).join("");
        }
      }
      var chipsBar = document.querySelector("#v .dsc .chips");
      if (chipsBar && !document.querySelector("#v .dsc .loc-filter-bar")) {
        var origins = Array.from(new Set(P.map(function (p) { return p[4]; }).filter(Boolean))).sort();
        if (origins.length > 0) {
          var activeLocs = (S.fl && S.fl.origin) ? S.fl.origin : [];
          var locBar = document.createElement("div");
          locBar.className = "chips loc-filter-bar";
          locBar.style.marginTop = "6px";
          locBar.innerHTML =
            '<span style="font-size:12px;font-weight:700;color:#4E6D45;margin-right:4px;align-self:center">Location:</span>' +
            '<span class="chip ' + (activeLocs.length === 0 ? "on" : "") + '" onclick="S.fl.origin=[];render()">All Locations</span>' +
            origins.map(function (loc) {
              var isOn = activeLocs.indexOf(loc) >= 0;
              return '<span class="chip ' + (isOn ? "on" : "") + '" onclick="S.fl.origin=[\'' + String(loc).replace(/'/g, "\\'") + '\'];render()">' + esc(loc) + '</span>';
            }).join("");
          chipsBar.after(locBar);
        }
      }
      var empBox = document.querySelector('#v .rs > div[style*="text-align:center"]') || document.querySelector("#v .rs .emp");
      if (empBox && !empBox.getAttribute("data-pibi-emp")) {
        empBox.setAttribute("data-pibi-emp", "1");
        var qSearchEl = document.getElementById("q");
        var qStr = (qSearchEl && qSearchEl.value ? qSearchEl.value : "").trim().toLowerCase();
        var staticMatches = [];
        if (staticMatches.length > 0) {
          empBox.outerHTML =
            '<div class="pibi-products-grid">' +
              staticMatches.map(function (sp) {
                var sIdx = PIBI_STATIC_PRODUCTS.indexOf(sp);
                return renderPibiStaticCard(sp, sIdx);
              }).join("") +
            '</div>';
        } else {
          var catWithCount = CAT.map(function (c, i) {
            var count = P.filter(function (p) { return p[2] === i; }).length;
            return { name: c, idx: i, count: count };
          }).filter(function (x) { return x.count > 0; });
          var quickCatsHtml = catWithCount.length > 0
            ? '<div style="margin-top:20px;padding-top:18px;border-top:1px solid #E2EBE0">' +
                '<div style="font-size:12px;font-weight:700;color:#586B5E;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.06em">Available Categories with Live Products</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">' +
                  catWithCount.map(function (c) {
                    return '<button type="button" class="chip" style="cursor:pointer;background:#EBF8E1;border:1px solid #B7DB9E;color:#11472C;padding:6px 14px;font-weight:700" onclick="S.fl={cat:[CAT[' + c.idx + ']]};render()">🌿 ' + esc(c.name) + ' (' + c.count + ')</button>';
                  }).join("") +
                '</div>' +
              '</div>'
            : '';
          empBox.innerHTML =
            '<div style="width:58px;height:58px;margin:0 auto 14px;border-radius:50%;background:#EBF8E1;border:2px solid #9AE060;display:flex;align-items:center;justify-content:center;font-size:26px">🌿</div>' +
            '<h3 style="margin:0 0 6px;color:#0B311E;font-size:19px;font-weight:800">No matching seller products found</h3>' +
            '<p style="margin:0 0 18px;color:#586B5E;font-size:14px">Try clearing the active filter or explore categories with live seller listings below.</p>' +
            '<button type="button" class="btn-primary-green" onclick="S.fl={};if(document.getElementById(\'q\'))document.getElementById(\'q\').value=\'\';render()">Show All Live Products (' + P.length + ') →</button>' +
            quickCatsHtml;
        }
      }
    }
  };

  var origHm = window.hm;
  window.hm = function () {
    if (typeof origHm === "function") origHm();
    if (Object.keys(FM).length === 0) {
      var sxEls = document.querySelectorAll("#v .sx");
      sxEls.forEach(function (el) {
        if (el.textContent && el.textContent.indexOf("Famous for their ingredient") >= 0) {
          var nextEl = el.nextElementSibling;
          el.remove();
          if (nextEl && nextEl.classList.contains("fam")) nextEl.remove();
        }
      });
    }
  };

  var AV_OPTIONS = [
    "Available",
    "Limited availability",
    "Temporarily unavailable",
    "Out of stock",
    "Discontinued",
  ];
  var normalizeAvailability = function (val) {
    var s = String(val || "Available").trim();
    var low = s.toLowerCase();
    if (low === "limited" || low === "limited availability") return "Limited availability";
    if (low === "temporarily unavailable") return "Temporarily unavailable";
    if (low === "out of stock") return "Out of stock";
    if (low === "discontinued") return "Discontinued";
    if (low === "available" || low === "in stock") return "Available";
    return s;
  };
  if (typeof GR !== "undefined" && Array.isArray(GR)) {
    var avGrp = GR.find(function (g) { return g && g[0] === "av"; });
    if (avGrp) {
      avGrp[2] = function (p) { return normalizeAvailability(p && p[7]); };
      avGrp[3] = AV_OPTIONS.slice();
    }
  }

  window.__getBuyerSort = function () {
    return (typeof S !== "undefined" && S && S.sort) ? S.sort : "rel";
  };

  window.__getBuyerPage = function () {
    return (typeof S !== "undefined" && S && S.page) ? S.page : "home";
  };

  window.__getBuyerPid = function () {
    return (typeof S !== "undefined" && S && S.pid) ? S.pid : null;
  };

  window.__getBuyerSellerId = function () {
    return (typeof S !== "undefined" && S && S.sellerViewId) ? S.sellerViewId : null;
  };

  window.__setBuyerSellerId = function (sid) {
    if (typeof S !== "undefined" && S && sid) {
      S.sellerViewId = sid;
    }
  };

  window.__setBuyerSort = function (val) {
    if (typeof S !== "undefined" && S) {
      S.sort = val || "rel";
    }
    if (typeof window.render === "function") {
      window.render();
    }
  };

  window.__openSellerProductsPage = function (sid) {
    S.sellerViewId = sid;
    go("seller-products");
  };

  var applyLocationsToFilter = function (locsArr) {
    S.fl = S.fl || {};
    if (!Array.isArray(locsArr) || locsArr.length === 0) {
      S.fl.origin = [];
      S.loc = ["All India", ""];
      S.la = "";
      return;
    }
    var allOrigins = Array.from(new Set(P.map(function (p) { return p && p[4]; }).filter(Boolean)));
    var matchedSet = {};
    var unmatchedNames = [];
    locsArr.forEach(function (item) {
      var city = String((item && item.c) || "").trim();
      var state = String((item && item.s) || "").trim();
      var cityLow = city.toLowerCase();
      var stateLow = state.toLowerCase();
      if (!cityLow) return;
      var foundAny = false;
      allOrigins.forEach(function (orig) {
        var oLow = String(orig || "").trim().toLowerCase();
        if (!oLow) return;
        if (oLow === cityLow || oLow.indexOf(cityLow) >= 0 || (stateLow && cityLow === stateLow && oLow.indexOf(stateLow) >= 0)) {
          matchedSet[orig] = true;
          foundAny = true;
        }
      });
      if (!foundAny && typeof SEL !== "undefined") {
        allOrigins.forEach(function (orig) {
          var hasSellerMatch = P.some(function (p) {
            if (!p || p[4] !== orig) return false;
            var selMeta = SEL[p[3]];
            var sLocStr = selMeta ? (typeof selMeta[2] === "string" ? selMeta[2] : JSON.stringify(selMeta[2] || "")) : "";
            return sLocStr.toLowerCase().indexOf(cityLow) >= 0;
          });
          if (hasSellerMatch) {
            matchedSet[orig] = true;
            foundAny = true;
          }
        });
      }
      if (!foundAny) unmatchedNames.push(city);
    });
    var matchedList = Object.keys(matchedSet);
    S.fl.origin = matchedList.length > 0 ? matchedList : unmatchedNames;
    if (locsArr.length === 1) {
      S.loc = [locsArr[0].c, locsArr[0].s || ""];
    } else {
      S.loc = [locsArr[0].c + " +" + (locsArr.length - 1), locsArr.map(function (x) { return x.c; }).join(", ")];
    }
    S.la = "";
  };

  var syncMultiLocModalUi = function () {
    var list = Array.isArray(window.__MULTI_LOCS_DRAFT__) ? window.__MULTI_LOCS_DRAFT__ : [];
    var isSelected = function (name) {
      var low = String(name || "").trim().toLowerCase();
      return list.some(function (x) { return String(x.c || "").trim().toLowerCase() === low; });
    };
    document.querySelectorAll("#ll .lchips > span").forEach(function (sp) {
      sp.classList.toggle("on", isSelected(sp.textContent));
    });
    document.querySelectorAll("#ll .lr").forEach(function (row) {
      var b = row.querySelector("b");
      var txt = b ? b.textContent.trim() : "";
      if (!txt || txt === "All of India" || row.getAttribute("onclick") && row.getAttribute("onclick").indexOf("S.lv=") >= 0) return;
      var cleanTxt = txt.indexOf("All of ") === 0 ? txt.slice(7) : txt;
      var on = isSelected(cleanTxt);
      var ck = row.querySelector(".ck2");
      if (on && !ck) {
        var sp = document.createElement("span");
        sp.className = "ck2";
        sp.textContent = "✓";
        row.appendChild(sp);
      } else if (!on && ck) {
        ck.remove();
      }
    });
    var cntEl = document.getElementById("pibiLocCount");
    if (cntEl) {
      cntEl.textContent = list.length === 0
        ? "All India (no filter)"
        : list.map(function (x) { return x.c; }).join(", ");
    }
  };

  window.__clearMultiLoc = function () {
    window.__MULTI_LOCS_DRAFT__ = [];
    S.locs = [];
    applyLocationsToFilter([]);
    persist();
    close_();
    render();
    toast("Location set to All India");
  };

  window.__applyMultiLoc = function () {
    var list = Array.isArray(window.__MULTI_LOCS_DRAFT__) ? window.__MULTI_LOCS_DRAFT__.slice() : [];
    S.locs = list;
    if (list.length > 0) {
      list.forEach(function (item) {
        S.rc = [[item.c, item.s || "", ""]].concat((S.rc || []).filter(function (x) { return x[0] !== item.c; })).slice(0, 4);
      });
    }
    applyLocationsToFilter(list);
    persist();
    close_();
    render();
    toast(list.length === 0 ? "Location set to All India" : "Locations: " + list.map(function (x) { return x.c; }).join(", "));
  };

  var origLocM = window.locM;
  if (typeof origLocM === "function" && !window.__PIBI_LOCM_WRAPPED__) {
    window.__PIBI_LOCM_WRAPPED__ = true;
    window.locM = function () {
      if (Array.isArray(S.locs) && S.locs.length > 0) {
        window.__MULTI_LOCS_DRAFT__ = S.locs.slice();
      } else if (S.loc && S.loc[0] && S.loc[0] !== "All India" && S.loc[0] !== "Current location" && S.loc[0].indexOf("+") < 0) {
        window.__MULTI_LOCS_DRAFT__ = [{ c: S.loc[0], s: S.loc[1] || "" }];
      } else {
        window.__MULTI_LOCS_DRAFT__ = [];
      }
      var res = origLocM.apply(this, arguments);
      var lcm = document.querySelector(".lcm");
      if (lcm && !document.getElementById("pibiLocFoot")) {
        var foot = document.createElement("div");
        foot.id = "pibiLocFoot";
        foot.className = "pibi-loc-foot";
        foot.innerHTML =
          '<span id="pibiLocCount" class="pibi-loc-cnt"></span>' +
          '<div class="pibi-loc-btns">' +
            '<button type="button" class="pibi-loc-clr" onclick="window.__clearMultiLoc()">Clear</button>' +
            '<button type="button" class="pibi-loc-apply" onclick="window.__applyMultiLoc()">Apply</button>' +
          '</div>';
        lcm.appendChild(foot);
      }
      syncMultiLocModalUi();
      return res;
    };
  }

  var origLsf = window.lsf;
  if (typeof origLsf === "function" && !window.__PIBI_LSF_WRAPPED__) {
    window.__PIBI_LSF_WRAPPED__ = true;
    window.lsf = function () {
      var res = origLsf.apply(this, arguments);
      setTimeout(syncMultiLocModalUi, 0);
      syncMultiLocModalUi();
      return res;
    };
  }

  var origPut = window.put;
  if (typeof origPut === "function" && !window.__PIBI_PUT_WRAPPED__) {
    window.__PIBI_PUT_WRAPPED__ = true;
    window.put = function (c, s, d) {
      var city = String(c || "").trim();
      var state = String(s || "").trim();
      var isModalOpen = Boolean(document.querySelector(".lcm #ll"));
      if (isModalOpen && city && city !== "All India" && city !== "Current location") {
        var list = Array.isArray(window.__MULTI_LOCS_DRAFT__) ? window.__MULTI_LOCS_DRAFT__.slice() : [];
        var idx = list.findIndex(function (x) { return String(x.c || "").toLowerCase() === city.toLowerCase(); });
        if (idx >= 0) {
          list.splice(idx, 1);
        } else {
          list.push({ c: city, s: state });
        }
        window.__MULTI_LOCS_DRAFT__ = list;
        syncMultiLocModalUi();
        return;
      }
      if (!city || city === "All India" || city === "Current location") {
        window.__MULTI_LOCS_DRAFT__ = [];
        S.locs = [];
        applyLocationsToFilter([]);
      } else {
        S.locs = [{ c: city, s: state }];
        applyLocationsToFilter(S.locs);
      }
      return origPut.apply(this, arguments);
    };
  }

  var origRender = window.render;
  window.render = function () {
    if (S && S.page !== "enquiries") {
      window.__MOB_ENQ_CHAT_OPEN__ = false;
    }
    if (!S._hydrated && (S.page === "home" || S.page === "discover" || S.page === "product" || S.page === "saved" || S.page === "enquiries" || S.page === "seller-products")) {
      nav();
      $("#v").innerHTML = '<div style="min-height:60vh"></div>';
      return;
    }

    if (S.page === "seller-products") {
      nav();
      var targetSid = String(S.sellerViewId || "");
      var rawMeta = (targetSid && typeof SEL !== "undefined" && SEL[targetSid]) ? SEL[targetSid] : ["Verified Seller", "Seller", "India"];
      var sName = String(rawMeta[0] || "Verified Seller");
      var sType = String(rawMeta[1] || "Seller");
      var sLoc = typeof rawMeta[2] === "object" && rawMeta[2] !== null
        ? String(rawMeta[2].placeOfOrigin || rawMeta[2].district || rawMeta[2].state || "India")
        : String(rawMeta[2] || "India");
      var sellerProds = P.filter(function (row) { return row && String(row[3] || "") === targetSid; });
      var firstProdId = sellerProds.length > 0 ? sellerProds[0][0] : null;
      var sRt = (firstProdId && typeof RT !== "undefined" && RT[firstProdId]) ? RT[firstProdId] : [0, 0];
      $("#v").innerHTML =
        '<div class=pbk><button class=bkb onclick="back()" aria-label="Go back">' + ic("back", 20) + '</button><span style="cursor:pointer" onclick="back()">Back to Product</span></div>' +
        '<div class="pibi-page-head" style="background:#FFFFFF;border:1px solid #D5E8C8;border-radius:20px;padding:18px 22px;margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">' +
          '<div style="display:flex;align-items:center;gap:14px">' +
            '<div style="width:54px;height:54px;border-radius:16px;background:#EBF8E1;border:2px solid #9AE060;color:#174B35;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px;flex-shrink:0">' +
              esc(sName.charAt(0).toUpperCase()) +
            '</div>' +
            '<div>' +
              '<h2 style="margin:0;color:#0B311E;font-size:22px;font-weight:800">' + esc(sName) + '</h2>' +
              '<p style="margin:4px 0 0;color:#586B5E;font-size:13.5px">' +
                esc(sType) + ' · ' + esc(sLoc) + ' · ' +
                '<strong style="color:#174B35">' + sellerProds.length + ' ' + (sellerProds.length === 1 ? "Product" : "Products") + '</strong>' +
                (Number(sRt[1] || 0) > 0 ? ' · <strong style="color:#15803D">' + Number(sRt[0]).toFixed(1) + ' ★ (' + sRt[1] + ' reviews)</strong>' : '') +
              '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn-primary-green" onclick="go(\'discover\')">Explore All Marketplace →</button>' +
        '</div>' +
        (sellerProds.length > 0
          ? '<div class="pibi-products-grid">' + sellerProds.map(renderPibiLiveProductCard).join("") + '</div>'
          : '<div class="pibi-empty-card">' +
              '<h3 style="margin:0 0 6px;color:#0B311E;font-size:19px;font-weight:800">No products listed by this seller</h3>' +
              '<button type="button" class="btn-primary-green" onclick="back()">Go Back →</button>' +
            '</div>');
      applyBuyerPageTheme();
      return;
    }

    if (S.page === "saved") {
      nav();
      var liveSaved = (S.saved || [])
        .map(function (id) { return P.find(function (p) { return p[0] === id; }); })
        .filter(Boolean);
      var savedQ = String(window.__SAVED_Q__ || "").trim();
      var savedCat = String(window.__SAVED_CAT__ || "All");
      var savedLoc = String(window.__SAVED_LOC__ || "All");
      var savedCatSet = {};
      var savedLocSet = {};
      liveSaved.forEach(function (p) {
        var cName = CAT[p[2]] || "Agricultural Products";
        if (cName) savedCatSet[cName] = true;
        var sellerInfo = (typeof SEL !== "undefined" && SEL[p[3]]) || [];
        var locName = String(p[4] || sellerInfo[2] || "").trim();
        if (locName) savedLocSet[locName] = true;
      });
      var savedCats = Object.keys(savedCatSet).sort();
      var savedLocs = Object.keys(savedLocSet).sort();
      if (savedCat !== "All" && !savedCatSet[savedCat]) {
        savedCat = "All";
        window.__SAVED_CAT__ = "All";
      }
      if (savedLoc !== "All" && !savedLocSet[savedLoc]) {
        savedLoc = "All";
        window.__SAVED_LOC__ = "All";
      }
      var buildSavedBodyHtml = function (qText, catVal, locVal) {
        var qLow = String(qText || "").trim().toLowerCase();
        var filtered = liveSaved.filter(function (p) {
          var cName = CAT[p[2]] || "Agricultural Products";
          var sellerInfo = (typeof SEL !== "undefined" && SEL[p[3]]) || [];
          var locName = String(p[4] || sellerInfo[2] || "").trim();
          if (catVal && catVal !== "All" && cName !== catVal) return false;
          if (locVal && locVal !== "All" && locName !== locVal) return false;
          if (qLow) {
            var titleStr = String(p[1] || "").toLowerCase();
            var sellerStr = String(sellerInfo[0] || "").toLowerCase();
            if (
              titleStr.indexOf(qLow) < 0 &&
              sellerStr.indexOf(qLow) < 0 &&
              cName.toLowerCase().indexOf(qLow) < 0 &&
              locName.toLowerCase().indexOf(qLow) < 0
            ) {
              return false;
            }
          }
          return true;
        });
        if (filtered.length > 0) {
          return '<div class="pibi-products-grid">' + filtered.map(renderPibiLiveProductCard).join("") + '</div>';
        }
        return (
          '<div class="pibi-empty-card">' +
            '<div style="width:58px;height:58px;margin:0 auto 14px;border-radius:50%;background:#EBF8E1;border:2px solid #9AE060;display:flex;align-items:center;justify-content:center;font-size:26px">🔖</div>' +
            '<h3 style="margin:0 0 6px;color:#0B311E;font-size:19px;font-weight:800">' + (liveSaved.length > 0 ? "No matching saved items" : "No saved products yet") + '</h3>' +
            '<p style="margin:0 0 18px;color:#586B5E;font-size:14px">' + (liveSaved.length > 0 ? "Try clearing your search or selecting All Categories / Locations." : "Tap the heart or bookmark icon on any product to save it here for quick access.") + '</p>' +
            '<button type="button" class="btn-primary-green" onclick="go(\'home\')">Browse Products →</button>' +
          '</div>'
        );
      };
      window.__filterSavedItems = function (qVal, catVal, locVal) {
        if (typeof qVal === "string") window.__SAVED_Q__ = qVal;
        if (typeof catVal === "string") window.__SAVED_CAT__ = catVal;
        if (typeof locVal === "string") window.__SAVED_LOC__ = locVal;
        var gridEl = document.getElementById("pibiSavedGrid");
        if (gridEl) {
          gridEl.innerHTML = buildSavedBodyHtml(
            window.__SAVED_Q__ || "",
            window.__SAVED_CAT__ || "All",
            window.__SAVED_LOC__ || "All"
          );
        }
      };
      $("#v").innerHTML =
        '<div class=pbk><button class=bkb onclick="back()" aria-label="Go back">' + ic("back", 20) + '</button><span style="cursor:pointer" onclick="back()">Back</span></div>' +
        '<h2 class="pibi-saved-title">Saved Items</h2>' +
        '<div class="pibi-saved-bar">' +
          '<div class="pibi-saved-search">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
            '<input id="pibiSavedSearchInput" type="search" value="' + esc(savedQ) + '" placeholder="Search saved items..." oninput="window.__filterSavedItems(this.value, null, null)" />' +
          '</div>' +
          '<span class="pibi-saved-div" aria-hidden="true"></span>' +
          '<div class="pibi-saved-cat-wrap pibi-saved-loc-wrap">' +
            '<select id="pibiSavedLocSelect" aria-label="Filter saved items by location" onchange="window.__filterSavedItems(null, null, this.value)">' +
              '<option value="All"' + (savedLoc === "All" ? " selected" : "") + '>All Locations</option>' +
              savedLocs.map(function (l) {
                return '<option value="' + esc(l) + '"' + (savedLoc === l ? " selected" : "") + '>' + esc(l) + '</option>';
              }).join("") +
            '</select>' +
            '<svg class="pibi-saved-cat-chev" viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</div>' +
          '<div class="pibi-saved-cat-wrap">' +
            '<select id="pibiSavedCatSelect" aria-label="Filter saved items by category" onchange="window.__filterSavedItems(null, this.value, null)">' +
              '<option value="All"' + (savedCat === "All" ? " selected" : "") + '>All Categories</option>' +
              savedCats.map(function (c) {
                return '<option value="' + esc(c) + '"' + (savedCat === c ? " selected" : "") + '>' + esc(c) + '</option>';
              }).join("") +
            '</select>' +
            '<svg class="pibi-saved-cat-chev" viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true"><path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</div>' +
        '</div>' +
        '<div id="pibiSavedGrid">' + buildSavedBodyHtml(savedQ, savedCat, savedLoc) + '</div>';
      return;
    }

    if (S.page === "notifs") {
      nav();
      var notifsList = S.nl || [];
      window.__markAllNotifsRead = function () {
        (notifsList || []).forEach(function (n) {
          n.u = 0;
          var enqId = S.enqIdByProduct && S.enqIdByProduct[n.s];
          if (enqId) memSeenEnqNotifs[enqId] = String(Date.now());
        });
        render();
        toast("All notifications marked as read");
      };
      $("#v").innerHTML =
        '<div class=pbk><button class=bkb onclick="back()" aria-label="Go back">' + ic("back", 20) + '</button><span style="cursor:pointer" onclick="back()">Back</span></div>' +
        '<div class="pibi-page-head">' +
          '<div>' +
            '<h2 style="margin:0;color:#0B311E;font-size:22px;font-weight:800">🔔 Notifications</h2>' +
            '<p style="margin:4px 0 0;color:#586B5E;font-size:13.5px">Live updates when sellers reply to your enquiries.</p>' +
          '</div>' +
          (notifsList.length > 0 ? '<button type="button" class="btn-secondary-green" onclick="window.__markAllNotifsRead()">Mark all as read</button>' : '') +
        '</div>' +
        (notifsList.length > 0
          ? '<div class="pibi-notif-list">' +
              notifsList.map(function (n) {
                var safePid = String(n.s || "").replace(/'/g, "\\'");
                return (
                  '<div class="pibi-notif-card ' + (n.u ? "unread" : "") + '" onclick="S.cp=\'' + safePid + '\';go(\'enquiries\')">' +
                    '<div class="pibi-notif-dot ' + (n.u ? "on" : "") + '"></div>' +
                    '<div style="flex:1;min-width:0">' +
                      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                        '<b style="color:#0B311E;font-size:14.5px">' + esc(n.a || "Seller update") + '</b>' +
                        (n.u ? '<span class="cat-badge badge-organic">New</span>' : '<span class="cat-badge badge-agri">Seen</span>') +
                        '<span style="margin-left:auto;font-size:12px;color:#586B5E">' + esc(n.w || "") + '</span>' +
                      '</div>' +
                      '<p style="margin:4px 0 0;font-size:13.5px;color:#152B1E">' + esc(n.b || "") + '</p>' +
                    '</div>' +
                    '<button type="button" class="btn-view-details" style="width:auto;padding:7px 14px;flex-shrink:0">Open Chat →</button>' +
                  '</div>'
                );
              }).join("") +
            '</div>'
          : '<div class="pibi-empty-card">' +
              '<div style="width:58px;height:58px;margin:0 auto 14px;border-radius:50%;background:#EBF8E1;border:2px solid #9AE060;display:flex;align-items:center;justify-content:center;font-size:26px">🔔</div>' +
              '<h3 style="margin:0 0 6px;color:#0B311E;font-size:19px;font-weight:800">You are all caught up!</h3>' +
              '<p style="margin:0 0 18px;color:#586B5E;font-size:14px">New replies from sellers will appear here automatically.</p>' +
              '<button type="button" class="btn-primary-green" onclick="go(\'enquiries\')">View Enquiries →</button>' +
            '</div>');
      return;
    }

    if (S.page === "enquiries") {
      nav();
      var enqFilter = window.__ENQ_FILTER__ || "All";
      var enqQ = (window.__ENQ_Q__ || "").trim().toLowerCase();
      var allThreads = (S.enq || []).slice().reverse().map(function (e) {
        var pid = e[0];
        var prod = P.find(function (x) { return x[0] == pid; }) || [pid, "Product", 0, "seller_verified", "India", "Standard", 25, "Available", "Produce", ""];
        var sellerArr = SEL[prod[3]] || ["Verified Seller", "Seller", "India"];
        var msgs = S.ch[pid] || [];
        var lastM = msgs.length > 0 ? msgs[msgs.length - 1] : null;
        var previewText = lastM
          ? (lastM.isDeleted ? "This message was deleted" : (lastM.t || ""))
          : (e[1] || "");
        return {
          pid: String(pid || ""),
          sellerId: String(prod[3] || ""),
          enqId: String((S.enqIdByProduct && S.enqIdByProduct[pid]) || pid || ""),
          prodName: String(prod[1] || "Product"),
          catName: String(CAT[prod[2]] || prod[8] || "Agricultural Produce"),
          sellerName: String(sellerArr[0] || "Verified Seller"),
          sellerType: String(sellerArr[1] || "Seller"),
          sellerLoc: String(sellerArr[2] || prod[4] || "India"),
          status: String(e[2] || "Sent"),
          dateStr: String(e[3] || "Recent"),
          qtyReq: String(e[4] || (prod[6] + " kg")),
          moqStr: String((prod[6] || 25) + " kg"),
          lastPreview: String(previewText),
          lastPreviewDeleted: Boolean(lastM && lastM.isDeleted),
          lastTime: String((lastM && lastM.m) ? lastM.m : (e[3] || "")),
          sellerOnline: Boolean(S.sellerOnlineByProduct && S.sellerOnlineByProduct[pid]),
          msgs: msgs,
        };
      });

      var sentCnt = allThreads.filter(function (t) { return t.status !== "Responded"; }).length;
      var respCnt = allThreads.filter(function (t) { return t.status === "Responded"; }).length;
      var filteredThreads = allThreads.filter(function (t) {
        if (enqFilter === "Sent" && t.status === "Responded") return false;
        if (enqFilter === "Responded" && t.status !== "Responded") return false;
        if (enqQ) {
          var hay = (t.sellerName + " " + t.prodName + " " + t.catName + " " + t.lastPreview).toLowerCase();
          if (hay.indexOf(enqQ) < 0) return false;
        }
        return true;
      });

      var targetSeller = window.__ENQ_TARGET_SELLER__ || "";
      var activeThread =
        allThreads.find(function (t) { return String(t.pid) === String(S.cp); }) ||
        filteredThreads[0] ||
        allThreads[0] ||
        null;
      window.__ENQ_TARGET_SELLER__ = "";
      if (activeThread) S.cp = activeThread.pid;

      var uProf = (S.userProfile && S.userProfile.profile) || {};
      var uUser = (S.userProfile && S.userProfile.user) || {};
      var sessUser = (B && typeof B.getSessionUser === "function" && B.getSessionUser()) || {};
      var myBuyerUserId = String(uUser.id || sessUser.id || "");
      var myBuyerName = uProf.businessName || uUser.name || "You";
      var reactionChoices = ["👍", "❤️", "😂", "😮", "🙏", "✅"];

      var getMsgDateKey = function (rawDt) {
        if (!rawDt) return "unknown";
        var d = new Date(rawDt);
        if (isNaN(d.getTime())) return "unknown";
        var y = d.getFullYear();
        var mo = String(d.getMonth() + 1);
        if (mo.length < 2) mo = "0" + mo;
        var da = String(d.getDate());
        if (da.length < 2) da = "0" + da;
        return y + "-" + mo + "-" + da;
      };

      var fmtDateDivider = function (rawDt, fallbackStr) {
        if (!rawDt) return fallbackStr || "Recent";
        var d = new Date(rawDt);
        if (isNaN(d.getTime())) return fallbackStr || "Recent";
        var dateLabel = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        var now = new Date();
        var todayKey = getMsgDateKey(now);
        var yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        var yestKey = getMsgDateKey(yest);
        var msgKey = getMsgDateKey(d);
        if (msgKey === todayKey) return "Today · " + dateLabel;
        if (msgKey === yestKey) return "Yesterday · " + dateLabel;
        return dateLabel;
      };

      var refreshEnquiriesPreserveScroll = async function (preservePid) {
        if (!B || typeof B.refreshEnquiries !== "function") return;
        try {
          var rr = await B.refreshEnquiries();
          if (rr && rr.success && Array.isArray(rr.data)) {
            window.__ENQ_SKIP_AUTO_SCROLL__ = true;
            window.__BUYER_APPLY_ENQUIRIES__(rr.data);
            if (preservePid) S.cp = preservePid;
          }
        } catch (err) {}
      };

      window.__openReactPicker = function (msgId, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_DELETE_CONFIRM_ID__ = "";
        window.__ENQ_REACT_PICKER_ID__ = (window.__ENQ_REACT_PICKER_ID__ === msgId) ? "" : msgId;
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
      };

      window.__toggleMsgReaction = async function (enqId, msgId, emoji, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_REACT_PICKER_ID__ = "";
        if (!enqId || !msgId || !B || typeof B.reactChatMessage !== "function") return;
        var pid = S.cp;
        var list = (S.ch && S.ch[pid]) || [];
        var target = list.find(function (x) { return String(x.id) === String(msgId); });
        if (target && myBuyerUserId) {
          var nextR = Object.assign({}, target.reactions || {});
          if (nextR[myBuyerUserId] === emoji) delete nextR[myBuyerUserId];
          else nextR[myBuyerUserId] = emoji;
          target.reactions = nextR;
        }
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
        var res = await B.reactChatMessage(enqId, msgId, emoji);
        if (!res || !res.success) {
          toast((res && res.error) || "Failed to update reaction.");
        }
        await refreshEnquiriesPreserveScroll(pid);
      };

      window.__startEditMsg = function (msgId, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_REACT_PICKER_ID__ = "";
        window.__ENQ_DELETE_CONFIRM_ID__ = "";
        var pid = S.cp;
        var list = (S.ch && S.ch[pid]) || [];
        var target = list.find(function (x) { return String(x.id) === String(msgId); });
        window.__ENQ_EDIT_MSG_ID__ = msgId;
        window.__ENQ_EDIT_DRAFT__ = target ? String(target.t || "") : "";
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
      };

      window.__cancelEditMsg = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_EDIT_MSG_ID__ = "";
        window.__ENQ_EDIT_DRAFT__ = "";
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
      };

      window.__saveEditMsg = async function (enqId, msgId, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        var editInp = document.getElementById("pibiEditMsgInput");
        var newText = (editInp ? editInp.value : (window.__ENQ_EDIT_DRAFT__ || "")).trim();
        if (!newText) {
          toast("Message cannot be empty.");
          return;
        }
        if (!enqId || !msgId || !B || typeof B.editChatMessage !== "function") return;
        var pid = S.cp;
        window.__ENQ_EDIT_MSG_ID__ = "";
        window.__ENQ_EDIT_DRAFT__ = "";
        var list = (S.ch && S.ch[pid]) || [];
        var target = list.find(function (x) { return String(x.id) === String(msgId); });
        if (target) {
          target.t = newText;
          target.editedAt = new Date().toISOString();
        }
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
        var res = await B.editChatMessage(enqId, msgId, newText);
        if (!res || !res.success) {
          toast((res && res.error) || "Failed to edit message.");
        } else {
          toast("Message updated.");
        }
        await refreshEnquiriesPreserveScroll(pid);
      };

      window.__askDeleteMsg = function (msgId, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_REACT_PICKER_ID__ = "";
        window.__ENQ_EDIT_MSG_ID__ = "";
        window.__ENQ_DELETE_CONFIRM_ID__ = (window.__ENQ_DELETE_CONFIRM_ID__ === msgId) ? "" : msgId;
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
      };

      window.__cancelDeleteMsg = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_DELETE_CONFIRM_ID__ = "";
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
      };

      window.__confirmDeleteMsg = async function (enqId, msgId, ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        window.__ENQ_DELETE_CONFIRM_ID__ = "";
        if (!enqId || !msgId || !B || typeof B.deleteChatMessage !== "function") return;
        var pid = S.cp;
        var list = (S.ch && S.ch[pid]) || [];
        var target = list.find(function (x) { return String(x.id) === String(msgId); });
        if (target) {
          target.isDeleted = true;
          target.t = "";
          target.reactions = {};
        }
        window.__ENQ_SKIP_AUTO_SCROLL__ = true;
        render();
        var res = await B.deleteChatMessage(enqId, msgId);
        if (!res || !res.success) {
          toast((res && res.error) || "Failed to delete message.");
        } else {
          toast("Message deleted.");
        }
        await refreshEnquiriesPreserveScroll(pid);
      };

      var prevConvEl = document.getElementById("cm");
      var prevConvScrollTop = prevConvEl ? prevConvEl.scrollTop : null;
      var skipAutoScroll = Boolean(window.__ENQ_SKIP_AUTO_SCROLL__);
      window.__ENQ_SKIP_AUTO_SCROLL__ = false;

      var searchEl = document.getElementById("pibiEnqSearch");
      var hadSearchFocus = searchEl && document.activeElement === searchEl;
      var ciEl = document.getElementById("ci");
      var ciDraft = ciEl ? ciEl.value : "";
      var hadCiFocus = ciEl && document.activeElement === ciEl;
      var editInputEl = document.getElementById("pibiEditMsgInput");
      if (editInputEl && window.__ENQ_EDIT_MSG_ID__) {
        window.__ENQ_EDIT_DRAFT__ = editInputEl.value;
      }

      var isMobChatOpen = Boolean(window.__MOB_ENQ_CHAT_OPEN__);
      var dblCheckSvg = function (isBlue) {
        return '<svg class="pibi-dbl-chk" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="' + (isBlue ? "#2563EB" : "#64748B") + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12l5 5L17 6"/><path d="M7 12l5 5L23 6"/></svg>';
      };
      var iconSmile = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>';
      var iconEdit = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
      var iconTrash = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';

      var buildGroupedMsgsHtml = function (thread) {
        if (!thread.msgs || thread.msgs.length === 0) {
          return '<div style="text-align:center;color:#586B5E;font-size:13px;padding:18px">No messages yet. Start the conversation below.</div>';
        }
        var lastDateKey = "";
        var safeEnqId = String(thread.enqId || "").replace(/'/g, "\\'");
        return thread.msgs.map(function (m) {
          var dateKey = getMsgDateKey(m.rawDate);
          var dividerHtml = "";
          if (dateKey !== lastDateKey) {
            lastDateKey = dateKey;
            dividerHtml = '<div class="pibi-enq-date-wrap"><span class="pibi-enq-date-pill">' + esc(fmtDateDivider(m.rawDate, thread.dateStr)) + '</span></div>';
          }

          var isBuyerMsg = m.f === "b";
          var msgId = String(m.id || "");
          var safeMsgId = msgId.replace(/'/g, "\\'");
          var isDeleted = Boolean(m.isDeleted);
          var isEditing = Boolean(msgId && window.__ENQ_EDIT_MSG_ID__ === msgId);
          var isConfirmDel = Boolean(msgId && window.__ENQ_DELETE_CONFIRM_ID__ === msgId);
          var isReactOpen = Boolean(msgId && window.__ENQ_REACT_PICKER_ID__ === msgId);
          var canMutate = Boolean(isBuyerMsg && !isDeleted && msgId);
          var senderLabel = String((isBuyerMsg ? myBuyerName : thread.sellerName) || "User");

          var reactCounts = {};
          var myEmojiMap = {};
          if (!isDeleted && m.reactions && typeof m.reactions === "object") {
            Object.keys(m.reactions).forEach(function (uid) {
              var em = m.reactions[uid];
              if (!em) return;
              reactCounts[em] = (reactCounts[em] || 0) + 1;
              if (myBuyerUserId && String(uid) === myBuyerUserId) {
                myEmojiMap[em] = true;
              }
            });
          }
          var reactKeys = Object.keys(reactCounts);
          var reactChipsHtml = reactKeys.length > 0
            ? '<div class="pibi-msg-reactions ' + (isBuyerMsg ? "me" : "seller") + '">' +
                reactKeys.map(function (em) {
                  var isMine = Boolean(myEmojiMap[em]);
                  var safeEm = String(em).replace(/'/g, "\\'");
                  return '<button type="button" class="pibi-react-chip ' + (isMine ? "on" : "") + '" onclick="window.__toggleMsgReaction(\'' + safeEnqId + '\',\'' + safeMsgId + '\',\'' + safeEm + '\',event)" title="Toggle reaction">' +
                    '<span>' + em + '</span>' +
                    '<span class="pibi-react-cnt">' + reactCounts[em] + '</span>' +
                  '</button>';
                }).join("") +
              '</div>'
            : "";

          var actionBarHtml = (!isDeleted && msgId && !isEditing)
            ? '<div class="pibi-msg-actions ' + (isReactOpen || isConfirmDel ? "open" : "") + '">' +
                (isConfirmDel
                  ? '<span class="pibi-del-confirm">' +
                      '<span>Delete?</span>' +
                      '<button type="button" class="pibi-del-yes" onclick="window.__confirmDeleteMsg(\'' + safeEnqId + '\',\'' + safeMsgId + '\',event)">Yes</button>' +
                      '<button type="button" class="pibi-del-no" onclick="window.__cancelDeleteMsg(event)">No</button>' +
                    '</span>'
                  : '<button type="button" class="pibi-msg-act-btn" title="React" aria-label="React to message" onclick="window.__openReactPicker(\'' + safeMsgId + '\',event)">' + iconSmile + '</button>' +
                    (canMutate
                      ? '<button type="button" class="pibi-msg-act-btn" title="Edit message" aria-label="Edit message" onclick="window.__startEditMsg(\'' + safeMsgId + '\',event)">' + iconEdit + '</button>' +
                        '<button type="button" class="pibi-msg-act-btn danger" title="Delete message" aria-label="Delete message" onclick="window.__askDeleteMsg(\'' + safeMsgId + '\',event)">' + iconTrash + '</button>'
                      : '')) +
                (isReactOpen
                  ? '<div class="pibi-react-popover ' + (isBuyerMsg ? "me" : "seller") + '" onclick="event.stopPropagation()">' +
                      reactionChoices.map(function (em) {
                        var safeEm = String(em).replace(/'/g, "\\'");
                        var activeCls = myEmojiMap[em] ? "on" : "";
                        return '<button type="button" class="pibi-react-opt ' + activeCls + '" onclick="window.__toggleMsgReaction(\'' + safeEnqId + '\',\'' + safeMsgId + '\',\'' + safeEm + '\',event)">' + em + '</button>';
                      }).join("") +
                    '</div>'
                  : '') +
              '</div>'
            : "";

          var bodyHtml = isDeleted
            ? '<div class="pibi-msg-deleted">' +
                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>' +
                '<span>This message was deleted</span>' +
              '</div>'
            : isEditing
              ? '<div class="pibi-msg-edit-box" onclick="event.stopPropagation()">' +
                  '<input id="pibiEditMsgInput" type="text" value="' + esc(window.__ENQ_EDIT_DRAFT__ || "") + '" oninput="window.__ENQ_EDIT_DRAFT__=this.value" onkeydown="if(event.key===\'Enter\'){event.preventDefault();window.__saveEditMsg(\'' + safeEnqId + '\',\'' + safeMsgId + '\',event);}else if(event.key===\'Escape\'){window.__cancelEditMsg(event);}" />' +
                  '<div class="pibi-msg-edit-btns">' +
                    '<button type="button" class="pibi-edit-cancel" onclick="window.__cancelEditMsg(event)">Cancel</button>' +
                    '<button type="button" class="pibi-edit-save" onclick="window.__saveEditMsg(\'' + safeEnqId + '\',\'' + safeMsgId + '\',event)">Save</button>' +
                  '</div>' +
                '</div>'
              : '<div style="font-size:13.5px;color:#152B1E;line-height:1.45;white-space:pre-line">' + esc(String(m.t || "")) + '</div>';

          return dividerHtml +
            '<div class="pibi-msg-row ' + (isBuyerMsg ? "me" : "seller") + '">' +
              '<div class="pibi-msg-av" aria-hidden="true">' +
                '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2D7A3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' +
              '</div>' +
              '<div class="pibi-msg-col ' + (isBuyerMsg ? "me" : "seller") + '">' +
                '<div class="pibi-msg-bubble-wrap ' + (isBuyerMsg ? "me" : "seller") + '">' +
                  (isBuyerMsg ? actionBarHtml : "") +
                  '<div class="pibi-msg-card ' + (isBuyerMsg ? "me" : "seller") + (isDeleted ? " deleted" : "") + '">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:4px">' +
                      '<span style="font-size:12.5px;font-weight:800;color:' + (isBuyerMsg ? "#11472C" : "#1B5E3A") + '">' + esc(senderLabel) + '</span>' +
                      '<span style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:#586B5E">' +
                        ((!isDeleted && m.editedAt) ? '<span class="pibi-msg-edited-tag">Edited</span>' : '') +
                        esc(String(m.m || "")) +
                        (isBuyerMsg && !isDeleted ? dblCheckSvg(true) : "") +
                      '</span>' +
                    '</div>' +
                    bodyHtml +
                  '</div>' +
                  (!isBuyerMsg ? actionBarHtml : "") +
                '</div>' +
                reactChipsHtml +
              '</div>' +
            '</div>';
        }).join("");
      };

      $("#v").innerHTML =
        '<div class="pibi-enq-wrap ' + (isMobChatOpen ? "mob-chat-open" : "mob-list-only") + '">' +
          (allThreads.length === 0
            ? '<div class="pibi-empty-card">' +
                '<div style="width:58px;height:58px;margin:0 auto 14px;border-radius:50%;background:#EBF8E1;border:2px solid #9AE060;display:flex;align-items:center;justify-content:center;font-size:26px">💬</div>' +
                '<h3 style="margin:0 0 6px;color:#0B311E;font-size:19px;font-weight:800">No enquiries yet</h3>' +
                '<p style="margin:0 0 18px;color:#586B5E;font-size:14px">Browse verified seller products and start a direct chat.</p>' +
                '<button type="button" class="btn-primary-green" onclick="go(\'discover\')">Explore Products →</button>' +
              '</div>'
            : '<div class="pibi-enq-grid">' +
                '<div class="pibi-enq-sidebar">' +
                  '<div class="pibi-enq-toolbar">' +
                    '<div class="pibi-enq-pills">' +
                      '<button type="button" class="' + (enqFilter === "All" ? "on" : "") + '" onclick="window.__ENQ_FILTER__=\'All\';render()">All (' + allThreads.length + ')</button>' +
                      '<button type="button" class="' + (enqFilter === "Sent" ? "on" : "") + '" onclick="window.__ENQ_FILTER__=\'Sent\';render()">Sent (' + sentCnt + ')</button>' +
                      '<button type="button" class="' + (enqFilter === "Responded" ? "on" : "") + '" onclick="window.__ENQ_FILTER__=\'Responded\';render()">Responded (' + respCnt + ')</button>' +
                    '</div>' +
                    '<div class="pibi-enq-search">' +
                      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#586B5E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
                      '<input id="pibiEnqSearch" type="text" placeholder="Search by Seller or product..." value="' + esc(window.__ENQ_Q__ || "") + '" oninput="window.__ENQ_Q__=this.value;render()" />' +
                    '</div>' +
                  '</div>' +
                  '<div class="pibi-enq-list">' +
                    (filteredThreads.length === 0
                      ? '<div style="padding:24px;text-align:center;color:#586B5E;font-size:13.5px">No matching chats found.</div>'
                      : filteredThreads.map(function (t) {
                          var isOn = activeThread && String(activeThread.pid) === String(t.pid);
                          var safePid = String(t.pid).replace(/'/g, "\\'");
                          var stClass = t.status === "Responded" ? "pibi-st-resp" : "pibi-st-new";
                          return (
                            '<div class="pibi-enq-item ' + (isOn ? "on" : "") + '" onclick="window.__MOB_ENQ_CHAT_OPEN__=true;S.cp=\'' + safePid + '\';render()">' +
                              '<div class="pibi-enq-item-thumb-wrap">' +
                                '<div class="pibi-enq-item-thumb">' + (typeof img === "function" ? img(t.pid, t.prodName) : "") + '</div>' +
                                (t.sellerOnline ? '<span class="pibi-online-dot" title="Online"></span>' : '') +
                              '</div>' +
                              '<div class="pibi-enq-item-body">' +
                                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
                                  '<b style="color:#0B311E;font-size:14.5px">' + esc(t.sellerName) + '</b>' +
                                  '<span style="color:#586B5E;font-size:11.5px;flex-shrink:0">' + esc(t.lastTime) + '</span>' +
                                '</div>' +
                                '<div class="pibi-enq-item-prod" style="color:#1B5E3A;font-size:12px;font-weight:700;margin-top:1px">' + esc(t.prodName) + '</div>' +
                                '<div class="pibi-enq-item-prev"><span' + (t.lastPreviewDeleted ? ' style="font-style:italic;color:#7C8B81"' : '') + '>' + esc(t.lastPreview) + '</span>' + dblCheckSvg(t.status === "Responded") + '</div>' +
                                '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
                                  '<span class="pibi-st-pill ' + stClass + '">' + esc(t.status) + '</span>' +
                                  '<span class="pibi-cat-tag">' + esc(t.catName) + '</span>' +
                                '</div>' +
                              '</div>' +
                            '</div>'
                          );
                        }).join("")) +
                  '</div>' +
                '</div>' +
                (activeThread
                  ? '<div class="pibi-enq-detail">' +
                      '<div class="pibi-enq-head">' +
                        '<div class="pibi-enq-head-left">' +
                          '<button type="button" class="pibi-enq-mob-back" onclick="window.__MOB_ENQ_CHAT_OPEN__=false;render()" aria-label="Back to enquiries">' +
                            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>' +
                          '</button>' +
                          '<div class="pibi-enq-head-thumb-wrap">' +
                            '<div class="pibi-enq-head-thumb">' + (typeof img === "function" ? img(activeThread.pid, activeThread.prodName) : "") + '</div>' +
                            (activeThread.sellerOnline ? '<span class="pibi-online-dot" title="Online"></span>' : '') +
                          '</div>' +
                          '<div class="pibi-enq-seller-meta">' +
                            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                              '<h2 style="margin:0;color:#0B311E;font-size:18px;font-weight:800">' + esc(activeThread.sellerName) + '</h2>' +
                              (activeThread.sellerOnline
                                ? '<span class="pibi-presence-pill online"><span class="pibi-presence-dot"></span>Online</span>'
                                : '<span class="pibi-presence-pill offline">Offline</span>') +
                            '</div>' +
                            '<div style="color:#586B5E;font-size:12.5px;margin-top:2px">' + esc(activeThread.prodName) + ' · ' + esc(activeThread.catName) + '</div>' +
                          '</div>' +
                        '</div>' +
                        '<div class="pibi-enq-head-actions">' +
                          '<button type="button" class="pibi-enq-view-green-btn" onclick="view(\'' + String(activeThread.pid).replace(/'/g, "\\'") + '\')">' +
                            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
                            '<span>View Product</span>' +
                          '</button>' +
                        '</div>' +
                      '</div>' +
                      '<div class="pibi-enq-prod-card">' +
                        '<div class="pibi-enq-prod-thumb">' + (typeof img === "function" ? img(activeThread.pid, activeThread.prodName) : "") + '</div>' +
                        '<div class="pibi-enq-prod-info">' +
                          '<div class="pibi-enq-prod-title">' + esc(activeThread.prodName) + '</div>' +
                          '<div class="pibi-enq-prod-cat"><span>Category:</span> <b>' + esc(activeThread.catName) + '</b></div>' +
                          '<div class="pibi-enq-prod-upd">' +
                            '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2D7A3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
                            '<span>Updated:</span> <b>' + esc(activeThread.dateStr) + '</b>' +
                          '</div>' +
                        '</div>' +
                        '<button type="button" class="pibi-enq-prod-arrow" onclick="view(\'' + String(activeThread.pid).replace(/'/g, "\\'") + '\')" aria-label="View product">' +
                          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>' +
                        '</button>' +
                      '</div>' +
                      '<div id="cm" class="pibi-enq-conv" onclick="if(window.__ENQ_REACT_PICKER_ID__||window.__ENQ_DELETE_CONFIRM_ID__){window.__ENQ_REACT_PICKER_ID__=\'\';window.__ENQ_DELETE_CONFIRM_ID__=\'\';window.__ENQ_SKIP_AUTO_SCROLL__=true;render();}">' +
                        buildGroupedMsgsHtml(activeThread) +
                      '</div>' +
                      '<div class="pibi-enq-reply">' +
                        '<input id="ci" type="text" placeholder="Type a message..." onkeydown="if(event.key===\'Enter\'){event.preventDefault();snd();}" />' +
                        '<button type="button" class="btn-primary-green" onclick="snd()">' +
                          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>' +
                          '<span>Send</span>' +
                        '</button>' +
                      '</div>' +
                    '</div>'
                  : '') +
              '</div>') +
        '</div>';

      var convBox = document.getElementById("cm");
      if (convBox) {
        if (skipAutoScroll && prevConvScrollTop !== null) convBox.scrollTop = prevConvScrollTop;
        else convBox.scrollTop = convBox.scrollHeight;
      }
      var newSearch = document.getElementById("pibiEnqSearch");
      if (newSearch && hadSearchFocus) {
        newSearch.focus();
        try { newSearch.setSelectionRange(newSearch.value.length, newSearch.value.length); } catch (err) {}
      }
      var newEditInp = document.getElementById("pibiEditMsgInput");
      if (newEditInp && window.__ENQ_EDIT_MSG_ID__) {
        newEditInp.focus({ preventScroll: true });
        try { newEditInp.setSelectionRange(newEditInp.value.length, newEditInp.value.length); } catch (err) {}
      }
      var newCi = document.getElementById("ci");
      if (newCi && ciDraft) newCi.value = ciDraft;
      if (newCi && hadCiFocus && !window.__ENQ_EDIT_MSG_ID__) newCi.focus({ preventScroll: true });
      return;
    }

    if (S.page === "profile") {
      nav();
      var uObj = (S.userProfile && S.userProfile.user) || {};
      var pObj = (S.userProfile && S.userProfile.profile) || {};
      var pCatDetails = (pObj.categoryDetails && typeof pObj.categoryDetails === "object") ? pObj.categoryDetails : {};
      var bType = String(pObj.buyerType || pCatDetails.buyerCategoryName || "").trim();
      var bTypes = [];
      var addOwnedBuyerType = function (val) {
        if (!val) return;
        if (Array.isArray(val)) { val.forEach(addOwnedBuyerType); return; }
        String(val).split(",").forEach(function (part) {
          var clean = String(part || "").trim();
          if (!clean) return;
          var exists = bTypes.some(function (x) { return x.toLowerCase() === clean.toLowerCase(); });
          if (!exists) bTypes.push(clean);
        });
      };
      // Show ONLY the classification(s) this buyer has selected/unlocked (never all DB categories)
      addOwnedBuyerType(bType);
      addOwnedBuyerType(pObj.buyerTypes);
      addOwnedBuyerType(pObj.unlockedCategories);
      addOwnedBuyerType(pCatDetails.buyerTypes);
      addOwnedBuyerType(pCatDetails.unlockedCategories);
      addOwnedBuyerType(uObj.buyerTypes);
      addOwnedBuyerType(uObj.unlockedCategories);
      if (bTypes.length === 0) bTypes = ["Individual"];
      if (!bType) bType = bTypes[0];
      var isSingleLockedClass = bTypes.length <= 1;
      var displayName = pObj.businessName || uObj.name || "Buyer Account";
      var initials = String(displayName).trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0] || ""; }).join("").toUpperCase() || "B";
      var usedSlots = sellersUsed().size;
      var maxSlots = window.cap();
      var pctUsed = maxSlots > 0 ? Math.min(100, Math.round((usedSlots / maxSlots) * 100)) : 0;

      $("#v").innerHTML =
        '<div class="pibi-profile-wrap">' +
          '<div class=pbk><button class=bkb onclick="back()" aria-label="Go back">' + ic("back", 20) + '</button><span style="cursor:pointer" onclick="back()">Back</span></div>' +
          '<div class="pibi-profile-hero">' +
            '<div class="pibi-profile-avatar">' + esc(initials) + '</div>' +
            '<div style="flex:1;min-width:200px">' +
              '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
                '<h2 style="margin:0;color:#0B311E;font-size:22px;font-weight:800">' + esc(displayName) + '</h2>' +
                '<span class="cat-badge ' + (uObj.buyerOnboarded ? "badge-organic" : "badge-raw") + '">' + (uObj.buyerOnboarded ? "✓ Approved Buyer" : "Pending Approval") + '</span>' +
              '</div>' +
              '<p style="margin:4px 0 0;color:#586B5E;font-size:13.5px">' + esc(uObj.email || "") + (uObj.mobile ? " · " + esc(uObj.mobile) : "") + '</p>' +
            '</div>' +
            '<div class="pibi-profile-tabs" style="margin-bottom:0">' +
              '<button type="button" class="btn-secondary-green" onclick="go(\'access\')">Plan &amp; Payments</button>' +
              '<button type="button" class="btn-secondary-green" onclick="go(\'saved\')">Saved Products</button>' +
              '<button type="button" class="btn-secondary-green" onclick="go(\'notifs\')">Notifications</button>' +
            '</div>' +
          '</div>' +
          '<div class="pibi-profile-grid">' +
            '<div class="pibi-profile-card">' +
              '<h3 style="margin:0 0 14px;color:#0B311E;font-size:18px;font-weight:800">Profile &amp; Business Details</h3>' +
              '<div class=f2>' +
                '<div><label>Buyer / business name</label><input id=bp_bname value="' + esc(pObj.businessName || uObj.name || "") + '"></div>' +
                '<div><label>Buyer classification</label>' +
                  (isSingleLockedClass
                    ? '<input id=bp_type value="' + esc(bType) + '" readonly>'
                    : '<select id=bp_type>' + bTypes.map(function (o) { return '<option ' + (o === bType ? 'selected' : '') + '>' + esc(o) + '</option>'; }).join("") + '</select>') +
                '</div>' +
                '<div><label>Email</label><input value="' + esc(uObj.email || "") + '" readonly></div>' +
                '<div><label>Mobile</label><input value="' + esc(uObj.mobile || "") + '" readonly></div>' +
                '<div><label>State</label><input id=bp_state value="' + esc(pObj.state || "") + '"></div>' +
                '<div><label>District</label><input id=bp_dist value="' + esc(pObj.district || "") + '"></div>' +
                '<div><label>PIN code</label><input id=bp_pin value="' + esc(pObj.pinCode || "") + '"></div>' +
                '<div><label>GSTIN (business only)</label><input id=bp_gst value="' + esc(pObj.gstin || "") + '" placeholder="33XXXXX0000X1Z5"></div>' +
              '</div>' +
              '<p class=mt style="margin-top:12px">Only your registered / approved buyer classification is shown here.</p>' +
              '<button class="btn-primary-green" style="margin-top:8px" onclick="saveBuyerProfileForm()">Save Profile Changes →</button>' +
            '</div>' +
            '<div style="display:flex;flex-direction:column;gap:16px">' +
              '<div class="pibi-profile-card">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">' +
                  '<h3 style="margin:0;color:#0B311E;font-size:17px;font-weight:800">Monthly Buyer Plan</h3>' +
                  '<span class="cat-badge badge-organic">' + (S.isExpired ? "Expired" : (S.daysRemaining || 0) + "d left") + '</span>' +
                '</div>' +
                '<div style="background:#F4FAF0;border:1px solid #D6E8CA;border-radius:14px;padding:12px 14px;margin-bottom:12px">' +
                  '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span style="color:#586B5E">Seller Slots Used</span><b style="color:#11472C">' + usedSlots + ' of ' + maxSlots + '</b></div>' +
                  '<div style="height:8px;background:#DCF2CB;border-radius:999px;overflow:hidden"><div style="width:' + pctUsed + '%;height:100%;background:linear-gradient(90deg,#2D7A3A,#68B82B);border-radius:999px"></div></div>' +
                '</div>' +
                '<button type="button" class="btn-primary-green" style="width:100%" onclick="go(\'access\')">Manage Plan &amp; Top-Up →</button>' +
              '</div>' +
              '<div class="pibi-profile-card">' +
                '<h3 style="margin:0 0 12px;color:#0B311E;font-size:17px;font-weight:800">Account Settings</h3>' +
                '<p style="margin:0 0 10px;font-size:13.5px">Email Verification <span class="cat-badge badge-organic">Verified</span></p>' +
                '<p style="margin:0 0 14px;font-size:13.5px"><a href="#" style="color:#1B5E3A;font-weight:700" onclick="event.preventDefault();go(\'terms\')">Terms &amp; Conditions</a> &nbsp;·&nbsp; <a href="#" style="color:#1B5E3A;font-weight:700" onclick="event.preventDefault();go(\'help\')">Help &amp; FAQs</a></p>' +
                '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
                  '<button class="btn" style="border-radius:999px;color:#B91C1C;border-color:#FCA5A5;background:#FEF2F2;font-weight:700;padding:8px 18px" onclick="window.__BUYER_BACKEND__.logout()">Log out</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      return;
    }

    if (typeof origRender === "function") origRender();
  };

  var buildNotifications = function (enqs) {
    var list = [];
    var seenMap = memSeenEnqNotifs;
    var enqNotifs = (enqs || [])
      .filter(function (e) {
        var msgs = Array.isArray(e.messages) ? e.messages : [];
        if (msgs.length > 0) {
          var lastMsg = msgs[msgs.length - 1];
          // If buyer already replied, do not keep returning a seller-message notification
          return String(lastMsg.senderRole || "").toUpperCase() === "SELLER";
        }
        return String(e.status || "").toUpperCase() === "RESPONDED";
      })
      .map(function (e) {
        var pid = e.productId || ("enq_" + e.id);
        var msgs = Array.isArray(e.messages) ? e.messages : [];
        var lastSellerMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
        var sig = String((lastSellerMsg && (lastSellerMsg.id || lastSellerMsg.createdAt)) || e.updatedAt || e.id);
        var isAlreadySeen = (S.page === "enquiries" && S.cp === pid) || seenMap[e.id] === sig;
        if (S.page === "enquiries" && S.cp === pid) {
          seenMap[e.id] = sig;
        }
        return {
          a: "Seller responded",
          b: (e.sellerName || "Seller") + " replied on " + (e.productTitle || "your enquiry") + ".",
          k: "Enquiries",
          s: pid,
          w: fmtDate(e.updatedAt),
          u: isAlreadySeen ? 0 : 1,
        };
      });
    return list.concat(enqNotifs);
  };

  window.__BUYER_APPLY_DATA__ = function (bundle) {
    var cats = Array.isArray(bundle.categories) ? bundle.categories : [];
    window.__BUYER_CATEGORIES__ = Array.isArray(bundle.buyerCategories) ? bundle.buyerCategories : [];
    var prods = Array.isArray(bundle.products) ? bundle.products : [];
    var access = bundle.access || {};
    var savedIds = Array.isArray(bundle.savedProductIds) ? bundle.savedProductIds : [];
    var enqs = Array.isArray(bundle.enquiries) ? bundle.enquiries : [];
    var profBundle = bundle.profileBundle || {};
    var payHist = Array.isArray(bundle.paymentHistory) ? bundle.paymentHistory : [];

    CAT.splice(0, CAT.length);
    CD.splice(0, CD.length);
    window.__CAT_IMG_MAP__ = {};
    window.__BUYER_HOME_CAT_NAMES__ = cats
      .filter(function (c) { return c && c.name && Boolean(c.showOnBuyerHome); })
      .map(function (c) { return c.name; });
    cats.forEach(function (c) {
      if (c && c.name) {
        CAT.push(c.name);
        CD.push(c.description || "Verified agricultural products");
        if (c.imageUrl) window.__CAT_IMG_MAP__[c.name] = c.imageUrl;
      }
    });

    Object.keys(SEL).forEach(function (k) { delete SEL[k]; });
    Object.keys(X).forEach(function (k) { delete X[k]; });
    Object.keys(IMG).forEach(function (k) { delete IMG[k]; });
    Object.keys(FM).forEach(function (k) { delete FM[k]; });
    P.splice(0, P.length);
    PS.splice(0, PS.length);

    var visibleProds = prods.filter(function (prod) {
      var st = String((prod && prod.status) || "").trim().toUpperCase();
      if (st && st !== "PUBLISHED" && st !== "APPROVED" && st !== "ACTIVE") {
        return false;
      }
      return true;
    });

    visibleProds.forEach(function (prod) {
      if (typeof RT !== "undefined" && prod.id) {
        RT[prod.id] = [Number(prod.averageRating || 0), Number(prod.reviewCount || 0)];
      }
      var sid = prod.sellerId || "seller_verified";
      if (!SEL[sid]) {
        SEL[sid] = [
          prod.sellerName || "Verified Seller",
          prod.sellerType || "Seller",
          prod.sellerDistrict || (prod.originLocation && prod.originLocation.placeOfOrigin) || "India",
        ];
      }
      window.__SELLER_CONTACTS__ = window.__SELLER_CONTACTS__ || {};
      if (!window.__SELLER_CONTACTS__[sid]) {
        var sObj = (prod.seller && typeof prod.seller === "object") ? prod.seller : {};
        var uObj = (sObj.user && typeof sObj.user === "object") ? sObj.user : {};
        window.__SELLER_CONTACTS__[sid] = {
          name: prod.sellerName || sObj.businessName || sObj.name || "Verified Seller",
          phone: prod.sellerMobile || prod.sellerPhone || prod.mobileNumber || prod.mobile || prod.phone || sObj.mobile || sObj.phone || sObj.mobileNumber || uObj.mobile || uObj.phone || "",
          email: prod.sellerEmail || prod.email || sObj.email || uObj.email || "",
          location: prod.sellerDistrict || sObj.district || (prod.originLocation && prod.originLocation.placeOfOrigin) || "Tamil Nadu",
        };
      }

      var cIdx = CAT.indexOf(prod.category);
      if (cIdx < 0 && prod.category) {
        CAT.push(prod.category);
        CD.push("Verified agricultural products");
        cIdx = CAT.length - 1;
      }
      if (cIdx < 0) cIdx = 0;

      var df = prod.dynamicFields || {};
      var origObj = (prod.originLocation && typeof prod.originLocation === "object") ? prod.originLocation : {};
      var origin = origObj.placeOfOrigin || origObj.sellerLocation || origObj.productionLocation || prod.sellerDistrict || "India";
      var isOrganic =
        String(prod.category || "").toLowerCase().indexOf("organic") >= 0 ||
        String(df.organicCertStatus || "").length > 0;
      var orgOrGrade = isOrganic ? "Organic" : (df.qualityGrade || "Standard");
      var moqQty = Number(prod.moq && prod.moq.quantity) || 25;
      var moqUnit = (prod.moq && prod.moq.unit) || "kg";
      var priceStr = (prod.moq && prod.moq.price)
        ? String(prod.moq.price)
        : (prod.moq && prod.moq.priceAmount ? "₹" + prod.moq.priceAmount + " / " + moqUnit : "");
      var avail = (prod.moq && prod.moq.availability) || "Available";
      var pType = prod.productType || prod.subcategory || prod.category || "Agricultural Produce";

      P.push([
        prod.id,
        prod.name,
        cIdx,
        sid,
        origin,
        orgOrGrade,
        moqQty,
        avail,
        pType,
        prod.description || "",
        priceStr,
        moqUnit,
      ]);

      window.__PROD_VIEWS__ = window.__PROD_VIEWS__ || {};
      window.__PROD_VIEWS__[prod.id] = Number(prod.viewsCount || 0);

      window.__LIVE_RT__ = window.__LIVE_RT__ || {};
      if (prod.reviewCount != null) {
        window.__LIVE_RT__[prod.id] = [Number(prod.averageRating || 0), Number(prod.reviewCount || 0)];
        if (typeof RT !== "undefined") {
          RT[prod.id] = [Number(prod.averageRating || 0), Number(prod.reviewCount || 0)];
        }
      } else {
        if (!window.__LIVE_RT__[prod.id]) window.__LIVE_RT__[prod.id] = [0, 0];
        if (typeof RT !== "undefined" && !RT[prod.id]) RT[prod.id] = [0, 0];
      }

      var certName =
        Array.isArray(prod.certifications) && prod.certifications[0]
          ? prod.certifications[0].certificationName || "Verified"
          : "None submitted";

      X[prod.id] = [
        df.qualityGrade || "Standard",
        df.size || (prod.moq && prod.moq.unit) || "Standard",
        certName,
      ];

      window.__PROD_DETAILS__ = window.__PROD_DETAILS__ || {};
      window.__PROD_DETAILS__[prod.id] = {
        originLocation: origObj,
        processing: (prod.processing && typeof prod.processing === "object") ? prod.processing : {},
        specifications: Array.isArray(prod.specifications) ? prod.specifications : [],
        certifications: Array.isArray(prod.certifications) ? prod.certifications : [],
        subcategory: prod.subcategory && String(prod.subcategory).trim() !== "Other" ? String(prod.subcategory).trim() : "",
        dynamicFields: df,
      };

      window.__PROD_IMAGES__ = window.__PROD_IMAGES__ || {};
      if (Array.isArray(prod.images) && prod.images.length > 0) {
        var imgUrls = prod.images
          .map(function (im) { return typeof im === "string" ? im : (im && im.url) || ""; })
          .filter(Boolean);
        window.__PROD_IMAGES__[prod.id] = imgUrls;
        if (imgUrls[0]) IMG[prod.id] = imgUrls[0];
        if (imgUrls[1]) IMG[prod.id + "-2"] = imgUrls[1];
        if (imgUrls[2]) IMG[prod.id + "-3"] = imgUrls[2];
      }
      window.__selectProdImg = function (pid, idx, thumbEl) {
        var urls = (window.__PROD_IMAGES__ && window.__PROD_IMAGES__[pid]) || [];
        var targetUrl = urls[idx];
        if (!targetUrl) return;
        var mainImg = document.querySelector("#v .azm img");
        if (mainImg) mainImg.setAttribute("src", targetUrl);
        document.querySelectorAll("#v .azt > div").forEach(function (d) { d.classList.remove("on"); });
        if (thumbEl) thumbEl.classList.add("on");
      };

      if (PS.length < 6 && prod.name) PS.push(prod.name);
      if (Object.keys(FM).length < 6 && origin && origin !== "India") {
        FM[prod.id] = origin + " " + (prod.productType || prod.name);
      }
    });

    if (PS.length === 0) {
      CAT.slice(0, 6).forEach(function (c) { PS.push(c); });
    }

    S.saved = savedIds;
    S.unlockedSellers = Array.isArray(access.unlockedSellerIds) ? access.unlockedSellerIds : [];
    S.slotsLimit = Number(access.sellerSlotsLimit || 10);
    S.pk = Math.max(0, Math.floor((S.slotsLimit - 10) / 10));
    S.daysRemaining = Number(access.daysRemaining != null ? access.daysRemaining : 30);
    S.planExpiresAt = access.planExpiresAt || null;
    S.isExpired = Boolean(access.isExpired);
    S.planPrices = (bundle && bundle.planPrices) ? bundle.planPrices : { buyerAnnual: 365, buyerTopup10: 10, buyerAnnualSlots: 10, buyerTopupSlots: 10 };
    S.userProfile = profBundle;

    S.py = payHist.map(function (p) {
      var rawSt = String(p.status || "").toUpperCase();
      return {
        d: fmtDate(p.paidAt || p.createdAt),
        t: p.plan || "Buyer Access",
        a: Number(p.amount || (p.amountPaise ? Math.round(Number(p.amountPaise) / 100) : 365)),
        i: p.transactionId || p.orderId || p.id,
        st: rawSt === "CONFIRMED" || rawSt === "SUCCESS" ? "Success" : rawSt === "FAILED" ? "Failed" : "Pending",
      };
    });

    S.enq = [];
    S.ch = {};
    S.enqIdByProduct = {};
    S.pidBySeller = {};
    S.reviewAccessByProduct = {};
    S.sellerOnlineByProduct = {};

    // Sort oldest -> newest so buyerScripts.js chats().reverse() displays most recent chat FIRST
    var sortedEnqs = enqs.slice().sort(function (a, b) {
      return new Date(a.updatedAt || a.createdAt || 0).getTime() - new Date(b.updatedAt || b.createdAt || 0).getTime();
    });

    sortedEnqs.forEach(function (e) {
      var pid = e.productId || ("enq_" + e.id);
      if (e.sellerId && !SEL[e.sellerId]) {
        SEL[e.sellerId] = [
          e.sellerName || "Verified Seller",
          e.sellerType || "Seller",
          e.sellerDistrict || "India",
        ];
      }
      if (!P.some(function (p) { return p[0] == pid; })) {
        var idxCat = Math.max(0, CAT.indexOf(e.productCategory));
        P.push([
          pid,
          e.productTitle || "Product",
          idxCat,
          e.sellerId,
          e.sellerDistrict || "India",
          "Standard",
          25,
          "Available",
          e.productCategory || "Produce",
          "",
        ]);
        X[pid] = ["Standard", "Standard", "Verified"];
      }

      S.enq.push([
        pid,
        e.message,
        fmtEnqStatus(e.status),
        fmtDate(e.updatedAt || e.createdAt),
        e.requestedQuantity || "—",
      ]);

      S.enqIdByProduct[pid] = e.id;
      S.sellerOnlineByProduct[pid] = Boolean(e.sellerOnline);
      if (e.sellerId && !S.pidBySeller[e.sellerId]) S.pidBySeller[e.sellerId] = pid;
      if (typeof B.hasReviewAccessFromEnquiry === "function" && B.hasReviewAccessFromEnquiry(e)) {
        S.reviewAccessByProduct[pid] = true;
      }

      var msgs = Array.isArray(e.messages) ? e.messages : [];
      S.ch[pid] = msgs.map(function (m) {
        return {
          id: m.id || "",
          senderId: m.senderId || "",
          f: String(m.senderRole || "").toUpperCase() === "SELLER" ? "s" : "b",
          t: m.isDeleted ? "" : (m.message || ""),
          m: fmtTime(m.createdAt),
          rawDate: m.createdAt || null,
          editedAt: m.editedAt || null,
          isDeleted: Boolean(m.isDeleted),
          reactions: (m.reactions && typeof m.reactions === "object" && !Array.isArray(m.reactions)) ? m.reactions : {},
        };
      });
    });

    S.nl = buildNotifications(enqs);

    if (profBundle.profile && (!memBuyerState.loc || S.loc[0] === "All India")) {
      var cCity = profBundle.profile.district || profBundle.profile.state;
      if (cCity) {
        S.loc = [cCity, profBundle.profile.district || cCity];
        S.la = cCity;
      }
    }

    var wasHydrated = Boolean(S._hydrated);
    S._hydrated = true;
    var validIdRe = /^[A-Za-z0-9_-]{1,80}$/;
    if (window.__BUYER_PENDING_PID__) {
      var pendingPid = String(window.__BUYER_PENDING_PID__).trim();
      window.__BUYER_PENDING_PID__ = null;
      if (!validIdRe.test(pendingPid)) {
        window.location.replace("/login");
        return;
      }
      var hasPendingProd = P.some(function (row) { return String(row[0]) === pendingPid; });
      if (hasPendingProd) {
        S.pid = pendingPid;
        S.page = "product";
      } else {
        S.pid = null;
        S.page = "home";
        var safeFallbackPath = window.__BUYER_PRE_ONBOARD_ONLY__ ? "/buyer/explore" : "/buyer";
        try {
          window.history.replaceState({ buyerPage: "home", pid: null, sid: null }, "", safeFallbackPath);
          document.cookie = "ulavan_active_path=" + encodeURIComponent(safeFallbackPath) + "; path=/; SameSite=Lax";
        } catch (e) {}
        if (typeof toast === "function") toast("Product not found.");
      }
    } else if (window.__BUYER_PENDING_SELLER_ID__) {
      var pendingSid = String(window.__BUYER_PENDING_SELLER_ID__).trim();
      window.__BUYER_PENDING_SELLER_ID__ = null;
      if (!validIdRe.test(pendingSid)) {
        window.location.replace("/login");
        return;
      }
      S.sellerViewId = pendingSid;
      S.page = "seller-products";
    } else if (!wasHydrated && window.__BUYER_INITIAL_PAGE__) {
      S.page = window.__BUYER_INITIAL_PAGE__;
    }
    render();
    if (P.length > 0 && B && typeof B.fetchReviews === "function") {
      var sellerReviewsMap = {};
      var reviewQueue = P.filter(function (prodRow) {
        var rpid = prodRow && prodRow[0];
        return rpid && String(rpid).indexOf("enq_") !== 0;
      });
      var runReviewBatches = function (idx) {
        if (idx >= reviewQueue.length) return Promise.resolve();
        var chunk = reviewQueue.slice(idx, idx + 4);
        return Promise.all(
          chunk.map(function (prodRow) {
            var rpid = prodRow[0];
            var sid = String(prodRow[3] || "");
            return B.fetchReviews(rpid).then(function (res) {
              if (res && res.success) {
                var d = res.raw || res.data || res;
                var list = d && Array.isArray(d.reviews) ? d.reviews : [];
                if (sid) {
                  sellerReviewsMap[sid] = sellerReviewsMap[sid] || [];
                  list.forEach(function (r) { sellerReviewsMap[sid].push(r); });
                }
                var avgVal = Number(d.averageRating || 0);
                var cntVal = Number(d.totalCount || 0);
                window.__LIVE_RT__ = window.__LIVE_RT__ || {};
                window.__LIVE_RT__[rpid] = [avgVal, cntVal];
                if (typeof RT !== "undefined") RT[rpid] = [avgVal, cntVal];
              }
            }).catch(function () {});
          })
        ).then(function () {
          return runReviewBatches(idx + 4);
        });
      };
      runReviewBatches(0).then(function () {
        var sellerRt = {};
        Object.keys(sellerReviewsMap).forEach(function (sid) {
          var seen = {};
          var unique = [];
          sellerReviewsMap[sid].forEach(function (r) {
            var rid = r && (r.id || r._id);
            var dk = rid ? String(rid) : JSON.stringify([r.buyerName || "", r.rating || 0, r.comment || "", r.createdAt || ""]);
            if (!seen[dk]) {
              seen[dk] = true;
              unique.push(r);
            }
          });
          var sum = 0;
          unique.forEach(function (r) { sum += Number(r.rating || 0); });
          var cnt = unique.length;
          sellerRt[sid] = [cnt > 0 ? Number((sum / cnt).toFixed(1)) : 0, cnt];
        });
        P.forEach(function (prodRow) {
          var rpid = prodRow && prodRow[0];
          var sid = prodRow ? String(prodRow[3] || "") : "";
          if (rpid && sid && sellerRt[sid]) {
            window.__LIVE_RT__ = window.__LIVE_RT__ || {};
            window.__LIVE_RT__[rpid] = sellerRt[sid];
            if (typeof RT !== "undefined") RT[rpid] = sellerRt[sid];
            document.querySelectorAll('[data-live-rating-pid="' + rpid + '"]').forEach(function (el) {
              el.innerHTML = formatRatingBadge(sellerRt[sid][0], sellerRt[sid][1]);
            });
          }
        });
        P.sort(function (a, b) {
          var ra = (typeof RT !== "undefined" && RT[a[0]]) ? RT[a[0]] : [0, 0];
          var rb = (typeof RT !== "undefined" && RT[b[0]]) ? RT[b[0]] : [0, 0];
          var hasA = Number(ra[1] || 0) > 0 ? 1 : 0;
          var hasB = Number(rb[1] || 0) > 0 ? 1 : 0;
          if (hasB !== hasA) return hasB - hasA;
          var avgDiff = Number(rb[0] || 0) - Number(ra[0] || 0);
          if (avgDiff !== 0) return avgDiff;
          return Number(rb[1] || 0) - Number(ra[1] || 0);
        });
        var sg = document.getElementById("pibiSellerGrid");
        if (sg && S.page === "home") {
          sg.innerHTML = P.map(renderPibiLiveProductCard).join("");
        } else if (S.page === "discover") {
          render();
        }
      });
    }
    if (S.isExpired && !window.__BUYER_EXPIRY_PROMPTED__) {
      window.__BUYER_EXPIRY_PROMPTED__ = true;
      setTimeout(function () {
        if (S.isExpired) window.openMonthlyRenewalModal();
      }, 300);
    }
  };

  window.__BUYER_APPLY_ENQUIRIES__ = function (enqs) {
    if (!Array.isArray(enqs)) return;
    var activeCp = S.cp;
    var prevAccessForActivePid = S.pid && S.reviewAccessByProduct ? Boolean(S.reviewAccessByProduct[S.pid]) : false;
    var inp = $("#ci");
    var draftText = inp ? inp.value : "";
    var hadFocus = inp && document.activeElement === inp;

    S.enq = [];
    S.ch = {};
    S.enqIdByProduct = {};
    S.pidBySeller = {};
    S.reviewAccessByProduct = {};
    S.sellerOnlineByProduct = {};

    // Sort oldest -> newest so buyerScripts.js chats().reverse() displays most recent chat FIRST
    var sortedEnqs = enqs.slice().sort(function (a, b) {
      return new Date(a.updatedAt || a.createdAt || 0).getTime() - new Date(b.updatedAt || b.createdAt || 0).getTime();
    });

    sortedEnqs.forEach(function (e) {
      var pid = e.productId || ("enq_" + e.id);
      if (e.sellerId && !SEL[e.sellerId]) {
        SEL[e.sellerId] = [
          e.sellerName || "Verified Seller",
          e.sellerType || "Seller",
          e.sellerDistrict || "India",
        ];
      }
      if (!P.some(function (p) { return p[0] == pid; })) {
        var idxCat = Math.max(0, CAT.indexOf(e.productCategory));
        P.push([
          pid,
          e.productTitle || "Product",
          idxCat,
          e.sellerId,
          e.sellerDistrict || "India",
          "Standard",
          25,
          "Available",
          e.productCategory || "Produce",
          "",
        ]);
        X[pid] = ["Standard", "Standard", "Verified"];
      }

      S.enq.push([
        pid,
        e.message,
        fmtEnqStatus(e.status),
        fmtDate(e.updatedAt || e.createdAt),
        e.requestedQuantity || "—",
      ]);
      S.enqIdByProduct[pid] = e.id;
      S.sellerOnlineByProduct[pid] = Boolean(e.sellerOnline);
      if (e.sellerId && !S.pidBySeller[e.sellerId]) S.pidBySeller[e.sellerId] = pid;
      if (typeof B.hasReviewAccessFromEnquiry === "function" && B.hasReviewAccessFromEnquiry(e)) {
        S.reviewAccessByProduct[pid] = true;
      }

      var msgs = Array.isArray(e.messages) ? e.messages : [];
      S.ch[pid] = msgs.map(function (m) {
        return {
          id: m.id || "",
          senderId: m.senderId || "",
          f: String(m.senderRole || "").toUpperCase() === "SELLER" ? "s" : "b",
          t: m.isDeleted ? "" : (m.message || ""),
          m: fmtTime(m.createdAt),
          rawDate: m.createdAt || null,
          editedAt: m.editedAt || null,
          isDeleted: Boolean(m.isDeleted),
          reactions: (m.reactions && typeof m.reactions === "object" && !Array.isArray(m.reactions)) ? m.reactions : {},
        };
      });
    });

    S.nl = buildNotifications(enqs);

    if (S.page === "product") {
      var nextAccessForActivePid = S.pid && S.reviewAccessByProduct ? Boolean(S.reviewAccessByProduct[S.pid]) : false;
      if (nextAccessForActivePid !== prevAccessForActivePid && S.pid) {
        window.__paintReviewsUI(S.pid, (window.__RV_DATA__ && window.__RV_DATA__[S.pid]) || { averageRating: 0, totalCount: 0, reviews: [] });
        if (nextAccessForActivePid) {
          toast("Seller confirmed delivery! You can now write a review and upload photos.");
        }
      }
      return;
    }

    if (activeCp) S.cp = activeCp;
    render();
    var newInp = $("#ci");
    if (newInp && draftText) newInp.value = draftText;
    if (newInp && hadFocus) newInp.focus({ preventScroll: true });
  };

  window.__BUYER_RESET_SESSION_STATE__ = function () {
    window.__LAST_TRACKED_VIEW_KEY__ = "";
    window.__LAST_TRACKED_PID__ = "";
    S._hydrated = false;
    S.userProfile = null;
  };

  window.__BUYER_HYDRATE__ = async function () {
    var activeBridge = window.__BUYER_BACKEND__ || B;
    var results = await Promise.all([
      activeBridge.fetchInitialBundle(),
      fetch("/api/v1/hero-banners", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .catch(function () { return { success: false, banners: [] }; }),
    ]);
    var bundle = results[0];
    var bannerRes = results[1];
    window.__LIVE_HERO_BANNERS__ = bannerRes && bannerRes.success && Array.isArray(bannerRes.banners)
      ? bannerRes.banners
      : [];
    window.__LIVE_DEFAULT_SLIDES__ = bannerRes && bannerRes.success && bannerRes.defaultSlides
      ? bannerRes.defaultSlides
      : {};
    window.__LIVE_PAGE_THEME__ = bannerRes && bannerRes.success && bannerRes.pageTheme
      ? bannerRes.pageTheme
      : {};
    applyBuyerPageTheme();
    window.__BUYER_APPLY_DATA__(bundle);
    window.__BUYER_ALREADY_HYDRATED__ = true;
    try { window.dispatchEvent(new Event("buyer:hydrated")); } catch (err) {}
  };

  if (!window.__BUYER_POLL__) {
    window.__BUYER_POLL__ = setInterval(function () {
      if (window.__ENQ_EDIT_MSG_ID__ || window.__ENQ_REACT_PICKER_ID__ || window.__ENQ_DELETE_CONFIRM_ID__) return;
      var shouldPollProduct = S.page === "product" && S._hydrated && S.pid && S.enqIdByProduct && S.enqIdByProduct[S.pid];
      if ((S.page === "enquiries" && S._hydrated) || shouldPollProduct) {
        B.refreshEnquiries().then(function (r) {
          if (window.__ENQ_EDIT_MSG_ID__ || window.__ENQ_REACT_PICKER_ID__ || window.__ENQ_DELETE_CONFIRM_ID__) return;
          if (r && r.success && Array.isArray(r.data)) {
            window.__ENQ_SKIP_AUTO_SCROLL__ = true;
            window.__BUYER_APPLY_ENQUIRIES__(r.data);
          }
        }).catch(function () {});
      }
    }, 5000);

    var lastBuyerSyncMs = 0;
    var triggerLiveDbSync = function (forceSync) {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      var nowMs = Date.now();
      if (!forceSync && nowMs - lastBuyerSyncMs < 15000) return;
      lastBuyerSyncMs = nowMs;
      if (typeof window.__BUYER_HYDRATE__ === "function") {
        window.__BUYER_HYDRATE__().catch(function () {});
      }
    };
    window.addEventListener("focus", function () { triggerLiveDbSync(false); });
    window.addEventListener("ulavan_categories_updated", function () { triggerLiveDbSync(true); });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") triggerLiveDbSync(false);
    });
  }
})();
`;

export function initBuyerRuntime(initialPage = "home", initialProductId = null, navigate = null, preOnboardOnly = false) {
  if (typeof window === "undefined") return;

  window.__BUYER_PRE_ONBOARD_ONLY__ = Boolean(preOnboardOnly);
  window.__BUYER_BACKEND__ = createBuyerBackendBridge(navigate);
  window.__BUYER_INITIAL_PAGE__ = initialPage || "home";

  if (initialPage === "product" && initialProductId) {
    window.__BUYER_PENDING_PID__ = initialProductId;
  }
  if (initialPage === "seller-products") {
    try {
      const qs = new URLSearchParams(window.location.search);
      const sid = qs.get("seller");
      if (sid) window.__BUYER_PENDING_SELLER_ID__ = sid;
    } catch { }
  }

  if (!window.__BUYER_PORTAL_INITIALIZED__) {
    window.__BUYER_PORTAL_INITIALIZED__ = true;

    // Execute original Buyer UI scripts in exact sequence 0 -> 5
    for (let i = 0; i < buyerScripts.length; i++) {
      const script = document.createElement("script");
      script.text = buyerScripts[i];
      document.head.appendChild(script);
      script.remove();
    }

    // Inject live PostgreSQL data & action adapter (preserves 100% of Buyer UI)
    const adapterScript = document.createElement("script");
    adapterScript.text = BUYER_LIVE_ADAPTER_SCRIPT;
    document.head.appendChild(adapterScript);
    adapterScript.remove();

    if (typeof window.render === "function") {
      const prevRender = window.render;
      window.render = function (...args) {
        const res = prevRender.apply(this, args);
        enhanceBuyerView();
        return res;
      };
    }

    if (typeof window.open_ === "function") {
      const prevOpen = window.open_;
      window.open_ = function (...args) {
        const res = prevOpen.apply(this, args);
        enhanceBuyerModal();
        return res;
      };
    }

    if (!window.__BUYER_MEDIA_BOUND__) {
      window.__BUYER_MEDIA_BOUND__ = true;
      const mq = window.matchMedia("(max-width: 900px)");
      const onViewportCross = () => {
        if (typeof window.render === "function") {
          window.render();
        }
      };
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", onViewportCross);
      }
    }

    if (typeof window.__BUYER_HYDRATE__ === "function") {
      window.__BUYER_HYDRATE__();
    }

    enhanceBuyerView();
  } else {
    if (typeof window.__BUYER_RESET_SESSION_STATE__ === "function") {
      window.__BUYER_RESET_SESSION_STATE__();
    }
    if (typeof window.buildHeader === "function") {
      window.buildHeader();
    }
    if (typeof window.__wireBuyerSearch === "function") {
      window.__wireBuyerSearch();
    }
    if (typeof window.__BUYER_HYDRATE__ === "function") {
      window.__BUYER_HYDRATE__();
    }
    if (typeof window.render === "function") {
      window.render();
    }
  }

  // Gate all page-leaving interactions on /buyer/explore to Buyer Onboarding Step 1
  if (window.__BUYER_PRE_ONBOARD_ONLY__ && !window.__BUYER_PRE_ONBOARD_WRAPPED__) {
    window.__BUYER_PRE_ONBOARD_WRAPPED__ = true;
    const goOnboardingStep1 = () => {
      if (typeof navigate === "function") {
        navigate("/onboarding?role=buyer&step=1");
      } else {
        window.location.assign("/onboarding?role=buyer&step=1");
      }
    };

    const prevGo = window.go;
    window.go = function (page, ...rest) {
      if (window.__BUYER_PRE_ONBOARD_ONLY__ && page && page !== "home" && page !== "product") {
        goOnboardingStep1();
        return;
      }
      if (typeof prevGo === "function") return prevGo.call(this, page, ...rest);
    };

    const prevSv = window.sv;
    window.sv = function (...args) {
      if (window.__BUYER_PRE_ONBOARD_ONLY__) {
        goOnboardingStep1();
        return;
      }
      if (typeof prevSv === "function") return prevSv.apply(this, args);
    };

    const prevFilterHeroCat = window.__filterHeroCat;
    window.__filterHeroCat = function (...args) {
      if (window.__BUYER_PRE_ONBOARD_ONLY__) {
        goOnboardingStep1();
        return;
      }
      if (typeof prevFilterHeroCat === "function") return prevFilterHeroCat.apply(this, args);
    };

    const prevWireSearch = window.__wireBuyerSearch;
    window.__wireBuyerSearch = function (...args) {
      if (typeof prevWireSearch === "function") prevWireSearch.apply(this, args);
      const qInp = document.getElementById("q");
      if (qInp && window.__BUYER_PRE_ONBOARD_ONLY__ && !qInp.dataset.preOnboardBound) {
        qInp.dataset.preOnboardBound = "1";
        qInp.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && window.__BUYER_PRE_ONBOARD_ONLY__) {
            e.preventDefault();
            goOnboardingStep1();
          }
        });
      }
    };
    window.__wireBuyerSearch();
  }

  // Sync buyer section state <-> URL pathname (for BOTH /buyer and /buyer/explore)
  // so every product/view gets its own URL and browser refresh stays on the exact active page
  if (!window.__BUYER_ROUTE_SYNC_WRAPPED__) {
    window.__BUYER_ROUTE_SYNC_WRAPPED__ = true;
    const VALID_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

    const getBuyerUrlForPage = (page, pid, sid) => {
      if (window.__BUYER_PRE_ONBOARD_ONLY__) {
        if (page === "product" && pid && VALID_ID_RE.test(String(pid))) {
          return "/buyer/explore/product/" + encodeURIComponent(String(pid));
        }
        return "/buyer/explore";
      }
      if (page === "discover") return "/buyer/discover";
      if (page === "enquiries") return "/buyer/enquiries";
      if (page === "saved") return "/buyer/saved";
      if (page === "notifs") return "/buyer/notifications";
      if (page === "profile") return "/buyer/profile";
      if (page === "access") return "/buyer/plan";
      if (page === "terms") return "/buyer/terms";
      if (page === "help") return "/buyer/help";
      if (page === "product" && pid && VALID_ID_RE.test(String(pid))) {
        return "/buyer/product/" + encodeURIComponent(String(pid));
      }
      if (page === "seller-products") {
        return "/buyer/seller-products" + (sid && VALID_ID_RE.test(String(sid)) ? "?seller=" + encodeURIComponent(String(sid)) : "");
      }
      return "/buyer";
    };

    const syncUrlToCurrentState = (replace = false) => {
      if (window.__BUYER_SUPPRESS_URL_SYNC__) return;
      const curPage = typeof window.__getBuyerPage === "function" ? window.__getBuyerPage() : "home";
      window.__BUYER_INITIAL_PAGE__ = curPage;
      const curPid = typeof window.__getBuyerPid === "function" ? window.__getBuyerPid() : null;
      const curSid = typeof window.__getBuyerSellerId === "function" ? window.__getBuyerSellerId() : null;
      const targetUrl = getBuyerUrlForPage(curPage, curPid, curSid);
      const currentUrl = window.location.pathname + window.location.search;
      const targetPath = targetUrl.split("?")[0];
      try {
        document.cookie = `ulavan_active_path=${encodeURIComponent(targetPath)}; path=/; SameSite=Lax`;
      } catch { }
      if (currentUrl !== targetUrl) {
        if (replace) {
          window.history.replaceState({ buyerPage: curPage, pid: curPid, sid: curSid }, "", targetUrl);
        } else {
          window.history.pushState({ buyerPage: curPage, pid: curPid, sid: curSid }, "", targetUrl);
        }
      }
    };

    if (typeof window.go === "function") {
      const prevGoSync = window.go;
      window.go = function (page, ...rest) {
        const res = prevGoSync.call(this, page, ...rest);
        syncUrlToCurrentState(false);
        return res;
      };
    }

    if (typeof window.view === "function") {
      const prevViewSync = window.view;
      window.view = function (pid, ...rest) {
        const cleanPid = String(pid || "").trim();
        if (!VALID_ID_RE.test(cleanPid)) {
          window.location.replace("/login");
          return;
        }
        const res = prevViewSync.call(this, cleanPid, ...rest);
        syncUrlToCurrentState(false);
        return res;
      };
    }

    if (typeof window.back === "function") {
      const prevBackSync = window.back;
      window.back = function (...args) {
        const res = prevBackSync.apply(this, args);
        syncUrlToCurrentState(false);
        return res;
      };
    }

    window.addEventListener("popstate", () => {
      const p = window.location.pathname;
      if (window.__BUYER_PRE_ONBOARD_ONLY__) {
        if (p === "/buyer/explore") {
          window.__BUYER_SUPPRESS_URL_SYNC__ = true;
          try {
            if (typeof window.go === "function") window.go("home");
          } finally {
            window.__BUYER_SUPPRESS_URL_SYNC__ = false;
          }
          try {
            document.cookie = `ulavan_active_path=${encodeURIComponent(p)}; path=/; SameSite=Lax`;
          } catch { }
          return;
        }
        if (p.startsWith("/buyer/explore/product/")) {
          let targetPid = "";
          try {
            targetPid = decodeURIComponent(p.replace("/buyer/explore/product/", "").split("/")[0] || "").trim();
          } catch { }
          if (!targetPid || p.slice("/buyer/explore/product/".length).includes("/") || !VALID_ID_RE.test(targetPid)) {
            window.location.replace("/login");
            return;
          }
          window.__BUYER_SUPPRESS_URL_SYNC__ = true;
          try {
            if (typeof window.view === "function") window.view(targetPid);
          } finally {
            window.__BUYER_SUPPRESS_URL_SYNC__ = false;
          }
          try {
            document.cookie = `ulavan_active_path=${encodeURIComponent(p)}; path=/; SameSite=Lax`;
          } catch { }
          return;
        }
        window.location.replace("/login");
        return;
      }

      let targetPage = "home";
      let targetPid = null;
      if (p === "/buyer" || p === "/buyer/home") targetPage = "home";
      else if (p.startsWith("/buyer/discover")) targetPage = "discover";
      else if (p.startsWith("/buyer/enquiries")) targetPage = "enquiries";
      else if (p.startsWith("/buyer/saved")) targetPage = "saved";
      else if (p.startsWith("/buyer/notifications")) targetPage = "notifs";
      else if (p.startsWith("/buyer/profile")) targetPage = "profile";
      else if (p.startsWith("/buyer/plan") || p.startsWith("/buyer/access")) targetPage = "access";
      else if (p.startsWith("/buyer/terms")) targetPage = "terms";
      else if (p.startsWith("/buyer/help")) targetPage = "help";
      else if (p.startsWith("/buyer/seller-products")) {
        targetPage = "seller-products";
        try {
          const sid = new URLSearchParams(window.location.search).get("seller");
          if (sid && !VALID_ID_RE.test(sid)) {
            window.location.replace("/login");
            return;
          }
          if (sid && typeof window.__setBuyerSellerId === "function") window.__setBuyerSellerId(sid);
        } catch { }
      } else if (p.startsWith("/buyer/product/")) {
        targetPage = "product";
        try {
          targetPid = decodeURIComponent(p.replace("/buyer/product/", "").split("/")[0] || "").trim();
        } catch { }
        if (!targetPid || p.slice("/buyer/product/".length).includes("/") || !VALID_ID_RE.test(targetPid)) {
          window.location.replace("/login");
          return;
        }
      } else {
        window.location.replace("/login");
        return;
      }

      window.__BUYER_SUPPRESS_URL_SYNC__ = true;
      try {
        if (targetPage === "product" && targetPid && typeof window.view === "function") {
          window.view(targetPid);
        } else if (typeof window.go === "function") {
          window.go(targetPage);
        }
      } finally {
        window.__BUYER_SUPPRESS_URL_SYNC__ = false;
      }
      try {
        document.cookie = `ulavan_active_path=${encodeURIComponent(p)}; path=/; SameSite=Lax`;
      } catch { }
    });
  }

  // Handle route / page navigation
  if (initialPage && typeof window.go === "function") {
    const currentPage = typeof window.__getBuyerPage === "function" ? window.__getBuyerPage() : "home";
    window.__BUYER_SUPPRESS_URL_SYNC__ = true;
    try {
      if (initialPage === "product" && initialProductId && typeof window.view === "function") {
        window.__BUYER_PENDING_PID__ = initialProductId;
        window.view(initialProductId);
      } else if (currentPage !== initialPage) {
        window.go(initialPage);
      }
    } finally {
      window.__BUYER_SUPPRESS_URL_SYNC__ = false;
    }
  }
}
