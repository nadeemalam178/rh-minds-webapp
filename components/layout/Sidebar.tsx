"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { ROLE_NAVIGATION, type NavItem } from "@/lib/navigation";
import { NavIcon } from "@/components/layout/NavIcon";
import { cn } from "@/lib/utils";

const GROUP_ORDER: NavItem["group"][] = ["Workspace", "Administration"];

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  if (!user) return null;

  const navItems = ROLE_NAVIGATION[user.role];

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] z-30 print:hidden">
      {/* Brand Header */}
      <div className="flex h-16 items-center gap-3 border-b border-[var(--border-subtle)] px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt="RH MINDS"
          className="h-9 w-9 shrink-0 rounded-xl shadow-xs ring-1 ring-black/10"
        />
        <div className="leading-tight">
          <span className="text-[15px] font-extrabold tracking-tight text-[var(--foreground)]">
            RH <span className="text-[#C81E24]">MINDS</span>
          </span>
          <p className="text-[11px] text-[var(--bronze)]">Smart Attendance</p>
        </div>
      </div>

      {/* Grouped Role Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-5">
        {GROUP_ORDER.map((groupName) => {
          const items = navItems.filter((item) => item.group === groupName);
          if (items.length === 0) return null;

          return (
            <div key={groupName}>
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]/75">
                {groupName}
              </p>
              <div className="space-y-1">
                {items.map((item) => {
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-full px-3.5 py-2.5 text-[14px] font-medium transition-colors",
                        isActive
                          ? "bg-[#C81E24] text-white shadow-sm shadow-[#C81E24]/20"
                          : "text-[var(--foreground)]/80 hover:bg-[var(--surface-inset)] hover:text-[var(--foreground)]"
                      )}
                    >
                      <NavIcon
                        name={item.icon}
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors",
                          isActive ? "text-white" : "text-[var(--bronze)]"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Compact Identity Footer */}
      <div className="border-t border-[var(--border-subtle)] px-4 py-3.5 bg-[var(--surface-inset)]/50">
        <p className="text-[12px] font-semibold text-[var(--foreground)] truncate">
          {user.name}
        </p>
        <p className="mt-0.5 text-[12px] text-[var(--bronze)] truncate">
          {user.roleLabel} · {user.employeeCode}
        </p>
      </div>
    </aside>
  );
}
