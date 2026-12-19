"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import "@/components/buyer/buyer.css";
import { initBuyerRuntime } from "@/components/buyer/buyerRuntime";
import HandshakeLoader from "@/components/ui/HandshakeLoader";

export default function BuyerPortal({ initialPage = "home", initialProductId = null, preOnboardOnly = false }) {
  const router = useRouter();
  const [hydrating, setHydrating] = useState(true);

  useEffect(() => {
    const onHydrated = () => setHydrating(false);
    window.addEventListener("buyer:hydrated", onHydrated);
    if (window.__BUYER_ALREADY_HYDRATED__) {
      queueMicrotask(onHydrated);
    }
    initBuyerRuntime(initialPage, initialProductId, (path) => router.push(path), preOnboardOnly);
    return () => {
      window.removeEventListener("buyer:hydrated", onHydrated);
    };
  }, [initialPage, initialProductId, preOnboardOnly, router]);

  return (
    <>
      {hydrating && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(180deg, #F4FCEB 0%, #E6F6D5 50%, #F1FAE8 100%)",
          }}
        >
          <HandshakeLoader fullscreen={false} />
        </div>
      )}
      <header id="hd" style={{ display: hydrating ? "none" : undefined }}></header>
      <main style={{ display: hydrating ? "none" : undefined }}>
        <div id="v"></div>
      </main>
      <footer style={{ display: hydrating ? "none" : undefined }}>
        <div className="in">
          <div>
            <h5>About</h5>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("help")}>
              How it works
            </a>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("discover")}>
              Discover products
            </a>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("enquiries")}>
              My enquiries
            </a>
            <a onClick={() => typeof window !== "undefined" && window.photos && window.photos()}>
              Upload product photos
            </a>
          </div>
          <div>
            <h5>Help</h5>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("help")}>
              Help and FAQs
            </a>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("access")}>
              Plan &amp; payments
            </a>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("access")}>
              Payments
            </a>
          </div>
          <div>
            <h5>Policies</h5>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("terms")}>
              Terms &amp; conditions
            </a>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("terms")}>
              Privacy policy
            </a>
            <a onClick={() => typeof window !== "undefined" && window.go && window.go("terms")}>
              Enquiry policy
            </a>
          </div>
          <div>
            <h5>Ulavan Santhai</h5>
            <div>
              Agricultural sourcing marketplace.<br />
              Enquiry-only: no cart, no checkout, no delivery promise.
            </div>
          </div>
        </div>
        <div className="cp">© 2026 Ulavan Santhai. Buyer portal prototype.</div>
      </footer>
      <div className="modal" id="m">
        <div className="mb" id="mb"></div>
      </div>
      <div className="toast" id="t"></div>
    </>
  );
}
