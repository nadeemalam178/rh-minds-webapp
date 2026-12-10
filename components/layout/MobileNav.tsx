"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  MOBILE_PRIMARY_NAV,
  ROLE_NAVIGATION,
  type NavItem,
} from "@/lib/navigation";
import { NavIcon } from "@/components/layout/NavIcon";
import { cn } from "@/lib/utils";

const GROUP_ORDER: NavItem["group"][] = ["Workspace", "Administration"];

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();

  if (!user) return null;

  const items = MOBILE_PRIMARY_NAV[user.role];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(20,25,24,0.05)] lg:hidden print:hidden"
    >
      <div
        className={cn(
          "grid",
          items.length === 4 ? "grid-cols-4" : "grid-cols-5"
        )}
      >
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
                "relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors",
                isActive
                  ? "text-[#C81E24] font-semibold"
                  : "text-[var(--bronze)] hover:text-[var(--foreground)]"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                  isActive ? "bg-[#C81E24]/12" : "bg-transparent"
                )}
              >
                <NavIcon
                  name={item.icon}
                  className={cn(
                    "h-[18px] w-[18px]",
                    isActive ? "text-[#C81E24]" : "text-[var(--bronze)]"
                  )}
                />
              </span>
              <span className="truncate max-w-full leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { user } = useAuth();

  if (!user) return null;

  const navItems = ROLE_NAVIGATION[user.role];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] shadow-2xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192.png"
                  alt="RH MINDS"
                  className="h-8 w-8 rounded-xl"
                />
                <div>
                  <span className="text-[14px] font-extrabold text-[var(--foreground)]">
                    RH <span className="text-[#C81E24]">MINDS</span>
                  </span>
                  <p className="text-[11px] text-[var(--bronze)]">
                    {user.roleLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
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
                            onClick={onClose}
                            className={cn(
                              "flex min-h-[44px] items-center gap-3 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors",
                              isActive
                                ? "bg-[#C81E24] text-white"
                                : "text-[var(--foreground)]/80 hover:bg-[var(--surface-inset)]"
                            )}
                          >
                            <NavIcon
                              name={item.icon}
                              className={cn(
                                "h-[18px] w-[18px]",
                                isActive ? "text-white" : "text-[var(--bronze)]"
                              )}
                            />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </nav>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
