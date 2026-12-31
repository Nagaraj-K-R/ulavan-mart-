"use client";

import { fetchActiveCategories } from "@/services/categoryApi";
import {
  logoutSession,
  setActivePortal,
  syncAuthCookies,
  getSessionUserSnapshot,
} from "@/services/sessionAuth";
import {
  fetchMarketplaceProducts,
  fetchMarketplaceProductById,
  trackMarketplaceProductView,
  fetchBuyerAccess,
  fetchBuyerSavedProducts,
  toggleBuyerSavedProduct,
  fetchBuyerProfile,
  updateBuyerProfile,
  fetchProductReviews,
  submitProductReview,
  uploadReviewImage,
  recordBuyerQuantityAccess,
  unlockBuyerSellerAccess,
} from "@/services/buyerApi";
import {
  createEnquiry,
  getBuyerEnquiries,
  replyToEnquiryAsBuyer,
  editEnquiryMessage,
  deleteEnquiryMessage,
  reactToEnquiryMessage,
  hasReviewAccessFromEnquiry,
} from "@/services/enquiryApi";
import {
  createRazorpayOrder,
  verifyRazorpayPayment,
  getPaymentHistory,
  fetchCurrentUserProfile,
  fetchLiveMembershipPlans,
  filterPaymentsByRole,
} from "@/services/paymentApi";
import { loadRazorpayScript } from "@/utils/loadRazorpay";

export function createBuyerBackendBridge(navigate) {
  const fetchInitialBundle = async () => {
    const [
      catsRes,
      prodsRes,
      accessRes,
      savedRes,
      enqRes,
      profRes,
      histRes,
      plansRes,
      buyerCatsRes,
    ] = await Promise.all([
      fetchActiveCategories().catch(() => null),
      fetchMarketplaceProducts().catch(() => null),
      fetchBuyerAccess().catch(() => null),
      fetchBuyerSavedProducts().catch(() => null),
      getBuyerEnquiries().catch(() => null),
      fetchBuyerProfile().catch(() => null),
      getPaymentHistory().catch(() => null),
      fetchLiveMembershipPlans().catch(() => null),
      fetchActiveCategories("buyer").catch(() => null),
    ]);

    const categories = Array.isArray(catsRes?.data)
      ? catsRes.data
      : Array.isArray(catsRes?.data?.categories)
      ? catsRes.data.categories
      : [];

    const buyerCategories = Array.isArray(buyerCatsRes?.data)
      ? buyerCatsRes.data
      : Array.isArray(buyerCatsRes?.data?.categories)
      ? buyerCatsRes.data.categories
      : [];

    const rawProducts = Array.isArray(prodsRes?.products) ? prodsRes.products : [];
    const products = rawProducts.filter((prod) => {
      const st = String(prod?.status || "").trim().toUpperCase();
      if (!st) return true;
      return st === "PUBLISHED" || st === "APPROVED" || st === "ACTIVE";
    });
    const access = accessRes?.success && accessRes.data ? accessRes.data : {};
    const savedProductIds =
      savedRes?.success && Array.isArray(savedRes.data) ? savedRes.data : [];
    const enquiries =
      enqRes?.success && Array.isArray(enqRes.data) ? enqRes.data : [];
    const profileBundle =
      profRes?.success && profRes.data ? profRes.data : {};
    const rawPaymentHistory =
      histRes?.success && Array.isArray(histRes.data) ? histRes.data : [];
    const paymentHistory = filterPaymentsByRole(rawPaymentHistory, "BUYER");
    const planPrices = {
      buyerAnnual: plansRes?.buyerAnnual || 365,
      buyerTopup10: plansRes?.buyerTopup10 || 10,
      buyerAnnualSlots: Math.max(1, Number(plansRes?.buyerAnnualSlots) || 10),
      buyerTopupSlots: Math.max(1, Number(plansRes?.buyerTopupSlots) || 10),
    };

    return {
      categories,
      buyerCategories,
      products,
      access,
      savedProductIds,
      enquiries,
      profileBundle,
      paymentHistory,
      planPrices,
    };
  };

  const upgradeSellerSlots = async ({ buyerUser, onSuccess, onError }) => {
    try {
      const orderRes = await createRazorpayOrder({ planId: "BUYER_TOPUP_10" });
      const orderData = orderRes?.data || orderRes?.raw?.data || orderRes;
      const orderId = orderData?.orderId || orderData?.id;

      if (!orderRes?.success || !orderId) {
        throw new Error(
          orderRes?.error || "Unable to create Razorpay order for +10 Sellers."
        );
      }

      const razorpayKey =
        orderData?.keyId ||
        orderData?.key ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      const isLoaded = razorpayKey ? await loadRazorpayScript() : false;

      if (
        !isLoaded ||
        !razorpayKey ||
        typeof window === "undefined" ||
        !window.Razorpay
      ) {
        throw new Error(
          "Razorpay checkout could not be loaded. Check your connection and try again."
        );
      }

      const options = {
        key: razorpayKey,
        amount: orderData?.amount || 1000,
        currency: orderData?.currency || "INR",
        name: "Ulavan Santhai",
        description:
          orderData?.plan?.name ||
          `Add ${Number(orderData?.plan?.sellerSlots) || 10} More Seller Access Slots`,
        image: "/images/ulavan-santhai-emblem@2x.png",
        order_id: orderId,
        prefill: {
          name: buyerUser?.name || "",
          email: buyerUser?.email || "",
          contact: buyerUser?.mobile || "",
        },
        theme: { color: "#0B3C26" },
        handler: async function (response) {
          try {
            const verifyRes = await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              paymentMethod: response.method || "RAZORPAY_ONLINE",
            });

            if (!verifyRes?.success) {
              throw new Error(
                verifyRes?.error || "Payment verification failed."
              );
            }

            if (onSuccess) {
              await onSuccess({
                transactionId:
                  response.razorpay_payment_id ||
                  verifyRes?.data?.paymentId ||
                  orderId,
                accessState:
                  verifyRes?.data?.accessState ||
                  verifyRes?.raw?.accessState ||
                  null,
              });
            }
          } catch (verifyErr) {
            if (onError) {
              onError(verifyErr?.message || "Payment verification failed.");
            }
          }
        },
        modal: {
          ondismiss: function () {
            if (onError) onError("");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      if (onError) {
        onError(err?.message || "Payment initialization failed.");
      }
    }
  };

  const renewMonthlyPlan = async ({ buyerUser, onSuccess, onError }) => {
    try {
      const orderRes = await createRazorpayOrder({ planId: "BUYER_ANNUAL" });
      const orderData = orderRes?.data || orderRes?.raw?.data || orderRes;
      const orderId = orderData?.orderId || orderData?.id;

      if (!orderRes?.success || !orderId) {
        throw new Error(orderRes?.error || "Unable to create Razorpay order for ₹365 monthly renewal.");
      }

      const razorpayKey =
        orderData?.keyId ||
        orderData?.key ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      const isLoaded = razorpayKey ? await loadRazorpayScript() : false;

      if (!isLoaded || !razorpayKey || typeof window === "undefined" || !window.Razorpay) {
        throw new Error("Razorpay checkout could not be loaded. Check your connection and try again.");
      }

      const options = {
        key: razorpayKey,
        amount: orderData?.amount || 36500,
        currency: orderData?.currency || "INR",
        name: "Ulavan Santhai",
        description: "Buyer Annual Plan Renewal (1 Year · 10 Sellers)",
        image: "/images/ulavan-santhai-emblem@2x.png",
        order_id: orderId,
        prefill: {
          name: buyerUser?.name || "",
          email: buyerUser?.email || "",
          contact: buyerUser?.mobile || "",
        },
        theme: { color: "#0B3C26" },
        handler: async function (response) {
          try {
            const verifyRes = await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              paymentMethod: response.method || "RAZORPAY_ONLINE",
            });
            if (!verifyRes?.success) {
              throw new Error(verifyRes?.error || "Payment verification failed.");
            }
            if (onSuccess) {
              await onSuccess({
                transactionId: response.razorpay_payment_id || verifyRes?.data?.paymentId || orderId,
              });
            }
          } catch (verifyErr) {
            if (onError) onError(verifyErr?.message || "Payment verification failed.");
          }
        },
        modal: {
          ondismiss: function () {
            if (onError) onError("");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      if (onError) onError(err?.message || "Payment initialization failed.");
    }
  };

  const logout = async () => {
    await logoutSession();
    if (typeof navigate === "function") {
      navigate("/login");
    }
  };

  const openSellerPortal = async () => {
    if (typeof window !== "undefined") {
      let target = "/onboarding?role=seller&step=1";
      let isActiveSeller = false;
      try {
        const res = await fetchCurrentUserProfile().catch(() => null);
        const uLive = res?.success && res.user ? res.user : null;
        if (uLive) {
          const sNorm = String(uLive.sellerStatus || uLive.sellerData?.status || "").trim().toLowerCase();
          const isApprovedLive = uLive.sellerApproved === true || sNorm === "approved" || sNorm === "active";
          if (uLive.sellerPaid && isApprovedLive) isActiveSeller = true;
        } else {
          const u = getSessionUserSnapshot();
          const sNorm = String(u?.sellerStatus || u?.sellerData?.status || "").trim().toLowerCase();
          const isApprovedMem = u?.sellerApproved === true || sNorm === "approved" || sNorm === "active";
          if (u?.sellerPaid && isApprovedMem) isActiveSeller = true;
        }
      } catch {
        // default onboarding
      }
      if (isActiveSeller) {
        syncAuthCookies({ role: "seller" });
        await setActivePortal("seller");
        target = "/seller/dashboard";
      } else {
        await setActivePortal("seller", { preview: true });
      }
      if (typeof navigate === "function") {
        navigate(target);
      }
    }
  };

  return {
    fetchInitialBundle,
    getSessionUser: getSessionUserSnapshot,
    toggleSaved: toggleBuyerSavedProduct,
    submitEnquiry: createEnquiry,
    sendChatMessage: replyToEnquiryAsBuyer,
    editChatMessage: editEnquiryMessage,
    deleteChatMessage: deleteEnquiryMessage,
    reactChatMessage: reactToEnquiryMessage,
    refreshEnquiries: getBuyerEnquiries,
    updateProfile: updateBuyerProfile,
    upgradeSellerSlots,
    renewMonthlyPlan,
    logout,
    openSellerPortal,
    fetchReviews: fetchProductReviews,
    submitReview: submitProductReview,
    uploadReviewImage,
    recordQuantityAccess: recordBuyerQuantityAccess,
    unlockSellerAccess: unlockBuyerSellerAccess,
    hasReviewAccessFromEnquiry,
    fetchProductDetail: fetchMarketplaceProductById,
    trackProductView: trackMarketplaceProductView,
  };
}
