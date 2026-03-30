"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Route } from "next";
import type { ReactNode } from "react";

const navigation = [
  { href: "/", label: "找房分析" },
  { href: "/admin/sources", label: "采集管理" }
] as const satisfies ReadonlyArray<{ href: Route; label: string }>;

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <header className="site-topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand" aria-label="合租找房助手首页">
            <span className="brand-mark">RR</span>
            <span className="brand-copy">
              <span className="brand-title">合租找房助手</span>
              <span className="brand-subtitle">按多人通勤和预算约束排序北京可租小区</span>
            </span>
          </Link>
          <nav className="nav-links" aria-label="主导航">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} className="nav-link" data-active={pathname === item.href ? "true" : "false"}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="site-shell">{children}</main>
    </>
  );
}
