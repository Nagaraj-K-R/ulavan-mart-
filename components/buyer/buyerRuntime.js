import { buyerScripts } from "@/data/buyerScripts";
import { enhanceBuyerModal, enhanceBuyerView } from "@/components/buyer/buyerMobileEnhancements";
import { createBuyerBackendBridge } from "@/components/buyer/buyerDataBridge";

const BUYER_LIVE_ADAPTER_SCRIPT = String.raw`
(function () {
  var B = window.__BUYER_BACKEND__;
  if (!B) return;

  // Clear mock seed arrays/objects & legacy localStorage prototype keys
  try {
    ["sv", "en", "rd", "x_bot", "x_py", "x_nl", "x_ur2", "x_ch2", "x_pk", "x_rc"].forEach(function (k) {
      localStorage.removeItem(k);
    });
  } catch (e) {}

  CAT.splice(0, CAT.length);
  CD.splice(0, CD.length);
  P.splice(0, P.length);
  PS.splice(0, PS.length);
  Object.keys(SEL).forEach(function (k) { delete SEL[k]; });
  Object.keys(X).forEach(function (k) { delete X[k]; });
  Object.keys(IMG).forEach(function (k) { delete IMG[k]; });
  Object.keys(FM).forEach(function (k) { delete FM[k]; });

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
    try {
      ["loc", "la", "rc"].forEach(function (k) {
        if (S[k] !== undefined) localStorage.setItem("x_" + k, JSON.stringify(S[k]));
      });
    } catch (e) {}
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

  window.openEnq = function (id) {
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;
    var started = S.ch[id] && S.enq.some(function (e) { return e[0] == id; });
    if (started) {
      S.cp = id;
      S.soloNext = id;
      close_();
      go("enquiries");
      return;
    }

    var dup = sellersUsed().has(p[3]);
    var u = sellersUsed().size;
    var c = cap();
    if (!dup && u >= c) return window.pay1(id);

    open_(
      '<h3 style="margin:0 0 12px">Send enquiry</h3>' +
        '<div class=mpc><div class=mpi>' + img(id, p[1]) + '</div><div><b>' + esc(p[1]) + '</b><div class=mt>' + esc(SEL[p[3]][0]) + ' · ' + esc(SEL[p[3]][2]) + '</div><div class=mt>MOQ ' + p[6] + ' kg · Price on request</div></div></div>' +
        '<div class=f2><div><label>Quantity (kg)</label><input id=eq type=number value="' + (S.pqi == id && S.pq ? S.pq : p[6]) + '"></div>' +
        '<div><label>Delivery location</label><input id=edl value="' + esc(S.loc && S.loc[0] != "All India" ? S.loc[0] + (S.loc[1] ? ", " + S.loc[1] : "") : "") + '" placeholder="City, state"></div></div>' +
        '<label style="margin-top:12px">Message to seller</label><textarea id=em rows=3 placeholder="Price, packing, certificates…"></textarea>' +
        '<div class=slot><div style="display:flex;justify-content:space-between"><b>Seller slots</b><span>' + (dup ? (c - u) + ' of ' + c + ' left (no change)' : (c - u) + ' → ' + Math.max(0, c - u - 1) + ' of ' + c + ' left') + '</span></div>' +
        '<div class=mtr style="margin:8px 0"><i style="width:' + Math.min(100, ((u + (dup ? 0 : 1)) / Math.max(1, c)) * 100) + '%"></i></div>' +
        '<span class=mt>' + (dup ? 'You already contacted this seller, so this enquiry is free.' : 'This enquiry uses 1 of your ' + c + ' seller slots.') + ' It is a request, not an order.</span></div>' +
        '<label style="font-weight:400"><input type=checkbox id=ea style="width:auto"> I accept the Terms &amp; conditions</label>' +
        '<div class=row><button class=btn onclick="close_()">Cancel</button><button class="btn pr" ' + GB + ' onclick="send(\'' + id + '\')">Send enquiry</button></div>',
      "560px"
    );
  };

  window.send = async function (id) {
    var ea = $("#ea");
    if (!ea || !ea.checked) return toast("Please accept the Terms & conditions");
    var p = P.find(function (x) { return x[0] == id; });
    if (!p) return;

    var qtyVal = ($("#eq") && $("#eq").value) || String(p[6]);
    var qy = qtyVal + " kg";
    var dl = ($("#edl") && $("#edl").value.trim()) || "";
    var msg = ($("#em") && $("#em").value.trim()) || "Please share price and packaging options.";

    toast("Sending enquiry...");
    var res = await B.submitEnquiry({
      productId: id,
      productTitle: p[1],
      productCategory: CAT[p[2]] || "Agricultural Products",
      sellerId: p[3],
      sellerName: SEL[p[3]] ? SEL[p[3]][0] : "Verified Seller",
      requestedQuantity: qy,
      unit: "kg",
      deliveryLocation: dl,
      message: msg,
    });

    if (!res || !res.success) {
      if (res && res.raw && res.raw.code === "SELLER_SLOTS_EXHAUSTED") {
        close_();
        return window.pay1(id);
      }
      return toast((res && res.error) || "Failed to send enquiry.");
    }

    close_();
    S.pq = 0;
    await window.__BUYER_HYDRATE__();
    S.cp = id;
    S.soloNext = id;
    go("enquiries");
    toast("Enquiry sent to " + (SEL[p[3]] ? SEL[p[3]][0] : "Seller"));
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

    if (inp && !t) inp.value = "";
    S.ch[pid] = S.ch[pid] || [];
    S.ch[pid].push({ f: "b", t: text, m: "Sending..." });
    render();

    var res = await B.sendChatMessage(enquiryId, text);
    if (!res || !res.success) {
      toast((res && res.error) || "Failed to send message.");
      return;
    }

    await window.__BUYER_HYDRATE__();
    S.cp = pid;
    render();
  };

  window.pay2 = function (id) {
    open_(
      '<h3 style="margin:0 0 4px">Add 10 more sellers</h3>' +
        '<p class=mt>One-time Razorpay pack for 10 additional unique sellers</p>' +
        '<div class=card style="background:var(--bg);display:flex;justify-content:space-between;align-items:center"><span>Additional 10 Seller Slots</span><b>₹10</b></div>' +
        '<p class=mt>Slots are credited immediately to your Buyer account after Razorpay verification.</p>' +
        '<div class=row><button class=btn onclick="close_()">Cancel</button><button class="btn pr" ' + GB + ' onclick="pay3(\'' + (id || "") + '\')">Pay ₹10 via Razorpay</button></div>',
      "440px"
    );
  };

  window.pay3 = function (id) {
    open_('<div class=pw><div class=sp></div><b>Connecting to Razorpay…</b><p class=mt>Complete payment in the Razorpay window</p></div>', "440px");
    var buyerUser = S.userProfile ? S.userProfile.user : null;
    B.upgradeSellerSlots({
      buyerUser: buyerUser,
      onSuccess: async function (info) {
        await window.__BUYER_HYDRATE__();
        render();
        open_(
          '<div class=pw><div class=ok>✓</div><h3>Payment successful</h3><p class=mt>10 more seller slots added · Ref ' + esc(info.transactionId || "") + '</p>' +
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
    var text = [
      "ULAVAN SANTHAI - BUYER RECEIPT",
      "==============================",
      "Reference : " + item.i,
      "Date      : " + item.d,
      "Plan      : " + item.t,
      "Amount    : Rs." + item.a,
      "Status    : " + (item.st || "Success"),
    ].join("\n");
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "Ulavan_Buyer_Receipt_" + (item.i || "txn") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  window.saveBuyerProfileForm = async function () {
    var payload = {
      businessName: ($("#bp_bname") && $("#bp_bname").value.trim()) || "",
      buyerType: ($("#bp_type") && $("#bp_type").value) || "Individual",
      city: ($("#bp_city") && $("#bp_city").value.trim()) || "",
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
    var u = sellersUsed().size;
    var c = cap();
    var buyerDisplayName =
      (S.userProfile &&
        ((S.userProfile.profile && S.userProfile.profile.businessName) ||
          (S.userProfile.user && S.userProfile.user.name))) ||
      "Buyer Account";

    var am = $("#am");
    if (am) {
      am.innerHTML =
        '<div style="cursor:default"><b>' + esc(buyerDisplayName) + '</b><br><span class=mt>' + u + ' of ' + c + ' sellers used</span></div><hr>' +
        '<div onclick="go(\'profile\')">Profile &amp; settings</div>' +
        '<div onclick="go(\'access\')">Plan &amp; payments</div>' +
        '<div onclick="go(\'terms\')">Terms &amp; conditions</div>' +
        '<div onclick="go(\'help\')">Help &amp; FAQs</div><hr>' +
        '<div onclick="window.__BUYER_BACKEND__.logout()" style="color:#CC0C39">Log out</div>';
    }
    var bsl = $("#bsl");
    if (bsl) {
      bsl.onclick = function () {
        B.openSellerPortal();
      };
    }
  };

  var origPlan = window.plan;
  window.plan = function () {
    S.pk = Math.max(0, Math.floor((cap() - 10) / 10));
    if (typeof origPlan === "function") origPlan();
    var expText = S.planExpiresAt ? "Expires on " + fmtDate(S.planExpiresAt) + " (" + S.daysRemaining + " days left)" : "Active · 365 days";
    var cardStat = document.querySelector("#v .stats .card");
    if (cardStat) {
      var stTag = cardStat.querySelector(".tag");
      if (stTag) stTag.textContent = S.daysRemaining > 0 ? "Active" : "Expired";
    }
    var rows = document.querySelectorAll("#v table tr");
    for (var i = 1; i < rows.length; i++) {
      var btn = rows[i].querySelector("button");
      if (btn) {
        (function (idx) {
          btn.onclick = function () { window.dlBuyerReceipt(idx); };
        })(i - 1);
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

  var origRender = window.render;
  window.render = function () {
    if (!S._hydrated && (S.page === "home" || S.page === "discover" || S.page === "product" || S.page === "saved" || S.page === "enquiries")) {
      nav();
      $("#v").innerHTML = '<div class=card style="padding:36px;text-align:center"><b>Loading live marketplace from database…</b></div>';
      return;
    }

    if (S.page === "profile") {
      nav();
      var uObj = (S.userProfile && S.userProfile.user) || {};
      var pObj = (S.userProfile && S.userProfile.profile) || {};
      var bType = pObj.buyerType || "Individual";
      var bTypes = ["Individual", "Business", "Manufacturer", "Reseller", "Other"];
      if (bTypes.indexOf(bType) < 0) bTypes.unshift(bType);

      $("#v").innerHTML =
        '<div class=pbk><button class=bkb onclick="back()" aria-label="Go back">' + ic("back", 20) + '</button><span style="cursor:pointer" onclick="back()">Back</span></div>' +
        '<div class=card style="display:flex;gap:10px;flex-wrap:wrap"><button class=btn onclick="go(\'access\')">Plan &amp; payments</button><button class=btn onclick="go(\'notifs\')">Notifications</button><button class=btn onclick="go(\'terms\')">Terms</button></div>' +
        '<h1>Profile and settings</h1><p class=sub>Captured at onboarding</p>' +
        '<div class=card><span class="tag gn">' + (uObj.buyerOnboarded ? "Approved" : "Pending") + '</span>' +
        '<div class=f2 style="margin-top:12px">' +
        '<div><label>Buyer / business name</label><input id=bp_bname value="' + esc(pObj.businessName || uObj.name || "") + '"></div>' +
        '<div><label>Buyer classification</label><select id=bp_type>' + bTypes.map(function (o) { return '<option ' + (o === bType ? 'selected' : '') + '>' + esc(o) + '</option>'; }).join("") + '</select></div>' +
        '<div><label>Email</label><input value="' + esc(uObj.email || "") + '" readonly></div>' +
        '<div><label>Mobile</label><input value="' + esc(uObj.mobile || "") + '" readonly></div>' +
        '<div><label>City / town</label><input id=bp_city value="' + esc(pObj.city || "") + '"></div>' +
        '<div><label>District</label><input id=bp_dist value="' + esc(pObj.district || "") + '"></div>' +
        '<div><label>PIN code</label><input id=bp_pin value="' + esc(pObj.pinCode || "") + '"></div>' +
        '<div><label>GSTIN (business only)</label><input id=bp_gst value="' + esc(pObj.gstin || "") + '" placeholder="33XXXXX0000X1Z5"></div>' +
        '</div>' +
        '<p class=mt style="margin-top:12px">Your classification personalises recommendations. It does not restrict any category.</p>' +
        '<button class="btn pr" onclick="saveBuyerProfileForm()">Save profile</button></div>' +
        '<div class=card><b>Account settings</b>' +
        '<p>Email <span class="tag gn">Verified</span></p>' +
        '<p><a href="#" onclick="event.preventDefault();go(\'terms\')">Terms and Conditions</a> &nbsp; <a href="#" onclick="event.preventDefault();go(\'help\')">Help and FAQs</a></p>' +
        '<button class=btn onclick="window.__BUYER_BACKEND__.openSellerPortal()">Switch to Seller view</button> ' +
        '<button class=btn style="color:#8a1f17" onclick="window.__BUYER_BACKEND__.logout()">Log out</button></div>';
      enhanceBuyerView();
      return;
    }

    if (typeof origRender === "function") origRender();
  };

  window.__BUYER_APPLY_DATA__ = function (bundle) {
    var cats = Array.isArray(bundle.categories) ? bundle.categories : [];
    var prods = Array.isArray(bundle.products) ? bundle.products : [];
    var access = bundle.access || {};
    var savedIds = Array.isArray(bundle.savedProductIds) ? bundle.savedProductIds : [];
    var enqs = Array.isArray(bundle.enquiries) ? bundle.enquiries : [];
    var profBundle = bundle.profileBundle || {};
    var payHist = Array.isArray(bundle.paymentHistory) ? bundle.paymentHistory : [];

    CAT.splice(0, CAT.length);
    CD.splice(0, CD.length);
    cats.forEach(function (c) {
      if (c && c.name) {
        CAT.push(c.name);
        CD.push(c.description || "Verified agricultural products");
      }
    });

    Object.keys(SEL).forEach(function (k) { delete SEL[k]; });
    Object.keys(X).forEach(function (k) { delete X[k]; });
    Object.keys(IMG).forEach(function (k) { delete IMG[k]; });
    Object.keys(FM).forEach(function (k) { delete FM[k]; });
    P.splice(0, P.length);
    PS.splice(0, PS.length);

    prods.forEach(function (prod) {
      var sid = prod.sellerId || "seller_verified";
      if (!SEL[sid]) {
        SEL[sid] = [
          prod.sellerName || "Verified Seller",
          prod.sellerType || "Seller",
          prod.sellerDistrict || (prod.originLocation && prod.originLocation.placeOfOrigin) || "India",
        ];
      }

      var cIdx = CAT.indexOf(prod.category);
      if (cIdx < 0 && prod.category) {
        CAT.push(prod.category);
        CD.push("Verified agricultural products");
        cIdx = CAT.length - 1;
      }
      if (cIdx < 0) cIdx = 0;

      var df = prod.dynamicFields || {};
      var origin = (prod.originLocation && prod.originLocation.placeOfOrigin) || prod.sellerDistrict || "India";
      var isOrganic =
        String(prod.category || "").toLowerCase().indexOf("organic") >= 0 ||
        String(df.organicCertStatus || "").length > 0;
      var orgOrGrade = isOrganic ? "Organic" : (df.qualityGrade || "Standard");
      var moqQty = Number(prod.moq && prod.moq.quantity) || 25;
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
      ]);

      var certName =
        Array.isArray(prod.certifications) && prod.certifications[0]
          ? prod.certifications[0].certificationName || "Verified"
          : "None submitted";

      X[prod.id] = [
        df.qualityGrade || "Standard",
        df.size || (prod.moq && prod.moq.unit) || "Standard",
        certName,
      ];

      if (Array.isArray(prod.images) && prod.images.length > 0) {
        if (prod.images[0] && prod.images[0].url) IMG[prod.id] = prod.images[0].url;
        if (prod.images[1] && prod.images[1].url) IMG[prod.id + "-2"] = prod.images[1].url;
        if (prod.images[2] && prod.images[2].url) IMG[prod.id + "-3"] = prod.images[2].url;
      }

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
    S.daysRemaining = Number(access.daysRemaining != null ? access.daysRemaining : 365);
    S.planExpiresAt = access.planExpiresAt || null;
    S.userProfile = profBundle;

    S.py = payHist.map(function (p) {
      return {
        d: fmtDate(p.paidAt || p.createdAt),
        t: p.plan || "Buyer Access",
        a: Number(p.amount || (p.amountPaise ? Math.round(Number(p.amountPaise) / 100) : 365)),
        i: p.transactionId || p.orderId || p.id,
        st: p.status === "CONFIRMED" || p.status === "SUCCESS" ? "Success" : p.status || "Pending",
      };
    });

    S.enq = [];
    S.ch = {};
    S.enqIdByProduct = {};

    enqs.forEach(function (e) {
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

      var msgs = Array.isArray(e.messages) ? e.messages : [];
      S.ch[pid] = msgs.map(function (m) {
        return {
          f: String(m.senderRole || "").toUpperCase() === "SELLER" ? "s" : "b",
          t: m.message,
          m: fmtTime(m.createdAt),
        };
      });
    });

    S.nl = enqs
      .filter(function (e) { return String(e.status || "").toUpperCase() === "RESPONDED"; })
      .map(function (e) {
        return {
          a: "Seller responded",
          b: (e.sellerName || "Seller") + " replied on " + (e.productTitle || "your enquiry") + ".",
          k: "Enquiries",
          s: e.productId || ("enq_" + e.id),
          w: fmtDate(e.updatedAt),
          u: 1,
        };
      });

    if (profBundle.profile && (!localStorage.getItem("x_loc") || S.loc[0] === "All India")) {
      var cCity = profBundle.profile.city || profBundle.profile.district;
      if (cCity) {
        S.loc = [cCity, profBundle.profile.district || cCity];
        S.la = cCity;
      }
    }

    S._hydrated = true;
    if (window.__BUYER_PENDING_PID__) {
      S.pid = window.__BUYER_PENDING_PID__;
      S.page = "product";
      window.__BUYER_PENDING_PID__ = null;
    }
    render();
  };

  window.__BUYER_HYDRATE__ = async function () {
    var bundle = await B.fetchInitialBundle();
    window.__BUYER_APPLY_DATA__(bundle);
  };

  if (!window.__BUYER_POLL__) {
    window.__BUYER_POLL__ = setInterval(function () {
      if (S.page === "enquiries" && S._hydrated) {
        B.refreshEnquiries().then(function (r) {
          if (r && r.success && Array.isArray(r.data)) {
            window.__BUYER_HYDRATE__();
          }
        }).catch(function () {});
      }
    }, 15000);
  }
})();
`;

export function initBuyerRuntime(initialPage = "home", initialProductId = null, navigate = null) {
  if (typeof window === "undefined") return;

  window.__BUYER_BACKEND__ = createBuyerBackendBridge(navigate);

  if (initialPage === "product" && initialProductId) {
    window.__BUYER_PENDING_PID__ = initialProductId;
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
    if (typeof window.buildHeader === "function") {
      window.buildHeader();
    }
    if (typeof window.__BUYER_HYDRATE__ === "function") {
      window.__BUYER_HYDRATE__();
    }
    if (typeof window.render === "function") {
      window.render();
    }
  }

  // Handle route / page navigation
  if (initialPage && typeof window.go === "function") {
    if (initialPage === "product" && initialProductId && typeof window.view === "function") {
      window.__BUYER_PENDING_PID__ = initialProductId;
      if (window.S) window.S.pid = initialProductId;
      window.go("product");
    } else if (window.S && window.S.page !== initialPage) {
      window.go(initialPage);
    }
  }
}
