"use client";

import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

export default function SellerHeader({ showAddProduct = true }) {
  return (
    <div className="flex items-center flex-wrap sm:justify-end gap-2 sm:gap-2.5">
      <Link
        href="/get-started"
        className="inline-flex items-center justify-center px-3.5 py-2 bg-white hover:bg-[#F4FAF0] text-[#11472C] text-[11px] sm:text-xs font-semibold rounded-full border border-[#D6E8CA] transition-colors shadow-2xs"
      >
        Switch role
      </Link>

      {showAddProduct && (
        <Link
          href="/seller/products/add"
          className="inline-flex items-center justify-center gap-1.5 pl-1.5 pr-4 py-1.5 bg-gradient-to-r from-[#11472C] via-[#1B5E3A] to-[#2D7A3A] hover:brightness-110 text-white text-xs font-extrabold rounded-full transition-all shadow-[0_4px_12px_rgba(17,71,44,0.22)]"
        >
          <span className="w-5 h-5 rounded-full bg-[#D4F54A] text-[#0B311E] flex items-center justify-center">
            <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
          </span>
          <span>Add Product</span>
        </Link>
      )}
    </div>
  );
}
