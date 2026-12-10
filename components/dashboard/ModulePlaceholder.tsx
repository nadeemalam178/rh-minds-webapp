"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Layers, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/auth-provider";
import { Card } from "@/components/ui/primitives";
import type { UserRole } from "@/types";

export function ModulePlaceholder({
  title,
  breadcrumb,
  description,
  allowedRoles,
  highlights,
}: {
  title: string;
  breadcrumb: string;
  description: string;
  allowedRoles: UserRole[];
  highlights: string[];
}) {
  const { user } = useAuth();
  const isAuthorized = user ? allowedRoles.includes(user.role) : false;

  return (
    <AppShell title={title} breadcrumb={breadcrumb}>
      {!isAuthorized ? (
        <Card className="p-8 text-center max-w-lg mx-auto mt-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#641E26]/40 text-[#F5C2C2]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#E9DED6]">
            Access Restricted
          </h2>
          <p className="mt-1.5 text-sm text-[#A88B78]">
            This module is not available for the {user?.roleLabel} role.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#641E26] px-4 py-2 text-xs font-medium text-[#E9DED6] hover:bg-[#81343A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Dashboard
          </Link>
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 max-w-3xl">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#641E26]/40 text-[#E9DED6]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-flex items-center rounded bg-[#641E26]/50 border border-[#9B4546]/50 px-2 py-0.5 text-[11px] font-semibold text-[#E9DED6]">
                Upcoming Phase Module
              </span>
              <h2 className="mt-2 text-lg font-semibold text-[#E9DED6]">
                {title}
              </h2>
              <p className="mt-1 text-sm text-[#A88B78] leading-relaxed">
                {description}
              </p>

              <div className="mt-5 border-t border-[#3D3232] pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#A88B78]/75">
                  Planned Capabilities
                </p>
                <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-xs text-[#E9DED6]/90"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#9B4546]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#3D3232] bg-[#191515] px-3.5 py-2 text-xs font-medium text-[#E9DED6] hover:bg-[#211C1C]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to {user?.roleLabel} Dashboard
                </Link>
              </div>
            </div>
          </div>
        </Card>
      )}
    </AppShell>
  );
}
