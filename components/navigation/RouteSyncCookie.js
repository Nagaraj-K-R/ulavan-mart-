"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function RouteSyncCookie() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    document.cookie = `ulavan_active_path=${encodeURIComponent(
      pathname
    )}; path=/; SameSite=Lax`;
  }, [pathname]);

  return null;
}
