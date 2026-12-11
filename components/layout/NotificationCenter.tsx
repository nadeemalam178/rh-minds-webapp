"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Calendar,
  CheckCheck,
  Clock,
  Palmtree,
  Users,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";
import type { NotificationCategory } from "@/types";

function CategoryIcon({ category }: { category: NotificationCategory }) {
  const base = "h-4 w-4";
  switch (category) {
    case "meeting":
      return <Video className={cn(base, "text-[var(--foreground)]")} />;
    case "attendance":
      return <Clock className={cn(base, "text-amber-400")} />;
    case "leave":
      return <Calendar className={cn(base, "text-emerald-400")} />;
    case "holiday":
      return <Palmtree className={cn(base, "text-[var(--bronze)]")} />;
    case "team":
      return <Users className={cn(base, "text-[#9B4546]")} />;
  }
}

export function NotificationCenter() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useAuth();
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

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        className="relative flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:border-[#81343A]"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <motion.span
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="absolute right-1.5 top-1.5 sm:-right-1 sm:-top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#9B4546] px-1 text-[10px] font-semibold text-[var(--foreground)] ring-2 ring-[#191515] tabular-nums"
          >
            {unreadCount}
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-x-3 top-16 z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96 rounded-xl border border-[var(--border)] bg-[#211C1C]/95 backdrop-blur-md shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">
                  Notifications
                </h3>
                <p className="text-[11px] text-[var(--bronze)]">
                  {unreadCount > 0
                    ? `${unreadCount} unread update${unreadCount > 1 ? "s" : ""}`
                    : "All caught up"}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-white hover:bg-[#641E26]/50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]/70">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[var(--bronze)]">
                  No notifications for this role.
                </div>
              ) : (
                notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--surface)]",
                      !item.read && "bg-[#641E26]/20"
                    )}
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                      <CategoryIcon category={item.category} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                          {item.title}
                        </p>
                        {!item.read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#9B4546]" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[var(--bronze)]">
                        {item.message}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--bronze)]/70">
                        {item.senderName} · {item.timestamp}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-[var(--border)] px-4 py-2.5 text-center">
              <Link
                href="/dashboard/notifications"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-[var(--foreground)] hover:text-[#9B4546]"
              >
                View notification center
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
