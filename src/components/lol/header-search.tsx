"use client";

import { usePathname } from "next/navigation";
import { SearchForm } from "./search-form";

/** The home page has its own large search, so the header one steps aside there. */
export function HeaderSearch() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <div className="w-full max-w-sm min-w-0">
      <SearchForm size="sm" />
    </div>
  );
}
