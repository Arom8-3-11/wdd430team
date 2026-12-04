"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS } from "@/lib/navigation";

type NavLinksProps = {
  className?: string;
  linkClassName?: string;
  /** Called after a link is clicked (used to close the mobile menu). */
  onNavigate?: () => void;
};

/**
 * `usePathname()` is only known at request time, so it lives behind Suspense.
 * The fallback renders the same links without the "current page" highlight,
 * so the navigation is present in the initial HTML.
 */
export default function NavLinks(props: NavLinksProps) {
  return (
    <Suspense fallback={<NavList {...props} pathname={null} />}>
      <ActiveNavList {...props} />
    </Suspense>
  );
}

function ActiveNavList(props: NavLinksProps) {
  return <NavList {...props} pathname={usePathname()} />;
}

function NavList({
  className,
  linkClassName,
  onNavigate,
  pathname,
}: NavLinksProps & { pathname: string | null }) {
  return (
    <ul className={className}>
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname !== null &&
          (item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`));

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={`${linkClassName ?? ""} ${
                isActive ? "bg-white/15 font-semibold" : ""
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
