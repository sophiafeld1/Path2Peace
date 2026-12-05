"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV_LINKS } from "@/lib/constants";
import { isActivePath } from "@/lib/isActivePath";

export default function MobileNav() {
  // The menu remembers which page it was opened on, so it closes by itself
  // whenever the visitor lands on another page (e.g. via an in-page button).
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  // Escape closes the menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenOn(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        onClick={() => setOpen(!open)}
        className="p-2 text-ink"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
      >
        {open ? (
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {open && (
        <div
          id="mobile-menu"
          className="absolute left-0 right-0 top-full bg-banner-bg shadow-lg border-t border-ink/10 z-50"
        >
          <div className="px-4 py-4 space-y-1">
            {NAV_LINKS.map((link) => {
              const hasChildren = "children" in link && link.children;
              return (
                <div key={link.href}>
                  <div className="flex items-center justify-between">
                    <Link
                      href={link.href}
                      onClick={() => setOpen(false)}
                      aria-current={pathname === link.href ? "page" : undefined}
                      className={`block py-2 text-[22px] font-semibold hover:text-teal-700 ${
                        isActivePath(pathname, link.href)
                          ? "text-teal-700 underline decoration-banner-line decoration-2 underline-offset-[6px]"
                          : "text-black"
                      }`}
                    >
                      {link.label}
                    </Link>
                    {hasChildren && (
                      <button
                        onClick={() =>
                          setExpandedGroup(
                            expandedGroup === link.label ? null : link.label
                          )
                        }
                        className="p-2 text-ink"
                      >
                        <svg
                          className={`h-4 w-4 transition-transform ${
                            expandedGroup === link.label ? "rotate-180" : ""
                          }`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {hasChildren && expandedGroup === link.label && (
                    <div className="pl-4 space-y-1">
                      {link.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setOpen(false)}
                          aria-current={pathname === child.href ? "page" : undefined}
                          className={`block py-2 text-[22px] font-semibold hover:text-teal-700 ${
                            pathname === child.href ? "text-teal-700" : "text-black"
                          }`}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
