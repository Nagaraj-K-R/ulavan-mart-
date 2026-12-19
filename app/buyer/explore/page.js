"use client";

import React from "react";
import BuyerPortal from "@/components/buyer/BuyerPortal";

export default function BuyerExplorePage() {
  return <BuyerPortal initialPage="home" preOnboardOnly />;
}
