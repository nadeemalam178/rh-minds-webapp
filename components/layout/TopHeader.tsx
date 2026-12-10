"use client";

import React from "react";
import { ChevronRight, Menu } from "lucide-react";
import { ProfileDropdown } from "@/components/layout/ProfileDropdown";
import { useAuth } from "@/components/providers/auth-provider";

export function TopHeader({
  title,
  breadcrumb,
  onOpenMobileMenu,
}: {
  title: string;
  breadcrumb?: string;
  onOpenMobileMenu: () => void;
}) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface)]/90 backdrop-blur-md px-3 sm:px-6 print:hidden">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--foreground)] hover:bg-[var(--surface-inset)] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt="RH MINDS"
          className="h-8 w-8 shrink-0 rounded-xl ring-1 ring-black/10 lg:hidden"
        />

        <div className="min-w-0">
          {breadcrumb && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-[var(--bronze)]">
              <span>{user?.roleLabel ?? "Workspace"}</span>
              <ChevronRight className="h-3 w-3" />
              <span>{breadcrumb}</span>
            </div>
          )}
          <h1 className="truncate text-[17px] sm:text-[18px] font-bold tracking-tight text-[var(--foreground)]">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <ProfileDropdown />
      </div>
    </header>
  );
}
