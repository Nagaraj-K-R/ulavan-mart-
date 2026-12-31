"use client";

import React, { Suspense, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import BuyerPortal from "@/components/buyer/BuyerPortal";

const VALID_PRODUCT_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

function ExploreProductContent() {
  const params = useParams();
  const router = useRouter();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const id = typeof rawId === "string" ? rawId.trim() : "";
  const isValid = Boolean(id && VALID_PRODUCT_ID_RE.test(id));

  useEffect(() => {
    if (!isValid) {
      router.replace("/login");
    }
  }, [isValid, router]);

  if (!isValid) return null;

  return <BuyerPortal initialPage="product" initialProductId={id} preOnboardOnly />;
}

export default function BuyerExploreProductPage() {
  return (
    <Suspense fallback={null}>
      <ExploreProductContent />
    </Suspense>
  );
}

