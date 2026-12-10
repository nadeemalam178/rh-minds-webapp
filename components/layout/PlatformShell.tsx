"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/platform", label: "Overview", icon: LayoutDashboard },
  { href: "/platform/organizations", label: "Organizations", icon: Building2 },
  { href: "/platform/audit-logs", label: "Audit Logs", icon: ScrollText },
];

export function PlatformShell({
  email,
  title,
  subtitle,
  actions,
  children,
}: {
  email: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { organizationId } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/supabase");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#111111] text-[#E9DED6] flex flex-col lg:flex-row">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#332A2A] bg-[#161313] transition-all duration-200 z-30",
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        )}
      >
        <div
          className={cn(
            "flex items-center border-b border-[#332A2A] py-4",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          <Link href="/platform" className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#641E26] text-[#E9DED6] border border-[#9B4546]/60">
              <ShieldAlert className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-[#E9DED6] truncate">
                  RH MINDS
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A88B78]">
                  Platform Control
                </div>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-[#A88B78] hover:bg-[#292323] hover:text-[#E9DED6]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="rounded-lg p-1.5 text-[#A88B78] hover:bg-[#292323] hover:text-[#E9DED6]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-1 p-2.5" aria-label="Platform navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/platform"
                ? pathname === "/platform"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",
                  collapsed ? "justify-center" : "gap-3",
                  active
                    ? "bg-[#641E26] text-[#E9DED6] border border-[#9B4546]/55"
                    : "text-[#A88B78] border border-transparent hover:bg-[#292323] hover:text-[#E9DED6]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#332A2A] p-3 space-y-2">
          {organizationId && (
            <Link
              href="/dashboard"
              title={collapsed ? "Org Workspace (/dashboard)" : undefined}
              className={cn(
                "flex items-center rounded-lg border border-[#81343A]/50 bg-[#641E26]/20 py-2 text-xs font-medium text-[#E9DED6] hover:bg-[#641E26]/40 transition-colors",
                collapsed ? "justify-center px-2" : "justify-center gap-2 px-3"
              )}
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Org Workspace</span>}
            </Link>
          )}

          {!collapsed && (
            <div className="space-y-2">
              <ThemeSwitcher className="w-full justify-between" />
              <div className="rounded-lg border border-[#332A2A] bg-[#1C1818] px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A88B78]">
                  Super Admin
                </div>
                <div className="mt-0.5 truncate text-xs font-medium text-[#E9DED6]">
                  {email}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSignOut}
            title={collapsed ? "Sign Out" : undefined}
            className={cn(
              "flex w-full items-center rounded-lg border border-[#3D3232] bg-[#1C1818] py-2 text-xs font-medium text-[#E9DED6] hover:border-[#81343A] hover:bg-[#292323] transition-colors",
              collapsed ? "justify-center px-2" : "justify-center gap-2 px-3"
            )}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#332A2A] bg-[#161313] px-4 py-3 lg:hidden">
        <Link href="/platform" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#641E26] text-[#E9DED6] border border-[#9B4546]/50">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#E9DED6] leading-tight">
              RH MINDS
            </div>
            <div className="text-[10px] uppercase tracking-wider text-[#A88B78]">
              Platform Control
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle platform menu"
          aria-expanded={mobileOpen}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#3D3232] bg-[#292323] text-[#E9DED6]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-b border-[#332A2A] bg-[#161313] p-3 space-y-1.5 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/platform"
                ? pathname === "/platform"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                  active
                    ? "bg-[#641E26] text-[#E9DED6]"
                    : "text-[#A88B78] hover:bg-[#292323] hover:text-[#E9DED6]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          {organizationId && (
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#E9DED6] bg-[#1C1818] border border-[#3D3232]"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Org Workspace (/dashboard)</span>
            </Link>
          )}
          <div className="pt-1 pb-1">
            <ThemeSwitcher className="w-full justify-between" />
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#F4B8B8] hover:bg-[#292323]"
          >
            <LogOut className="h-4 w-4" />
            <span className="truncate">Sign Out ({email})</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div
        className={cn(
          "flex-1 min-w-0 transition-all duration-200",
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        )}
      >
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#332A2A] pb-5">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#E9DED6]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-xs sm:text-sm text-[#A88B78]">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {actions}
              </div>
            )}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
