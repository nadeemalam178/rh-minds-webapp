"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, User } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar } from "@/components/ui/primitives";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";

export function ProfileDropdown() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  if (!user) return null;

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push("/");
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Account menu"
        className="flex min-h-[40px] sm:min-h-[36px] items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1 pl-1.5 pr-3 text-left transition-colors hover:border-[#C81E24]/50"
      >
        <Avatar initials={user.avatarInitials} size="sm" />
        <div className="hidden sm:block leading-tight">
          <p className="text-[12px] font-semibold text-[var(--foreground)]">
            {user.name}
          </p>
          <p className="text-[11px] text-[var(--bronze)]">{user.roleLabel}</p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--bronze)]" />
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-2 shadow-xl">
          <div className="border-b border-[var(--border-subtle)] px-4 py-2.5">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              {user.name}
            </p>
            <p className="truncate text-xs text-[var(--bronze)]">{user.email}</p>
            <p className="mt-1.5 inline-flex items-center rounded-full bg-[#C81E24]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#C81E24]">
              {user.roleLabel} · RH MINDS
            </p>
          </div>

          <div className="border-b border-[var(--border)] px-4 py-2.5 space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
              Theme
            </p>
            <ThemeSwitcher className="w-full justify-between" />
          </div>

          <div className="px-2 pt-1.5 space-y-0.5">
            <Link
              href="/dashboard/profile"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-[var(--foreground)] hover:bg-[var(--surface-inset)]"
            >
              <User className="h-3.5 w-3.5 text-[var(--bronze)]" />
              My Profile
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
