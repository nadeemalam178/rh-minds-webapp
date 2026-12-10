"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopHeader } from "@/components/layout/TopHeader";
import { MobileBottomNav, MobileDrawer } from "@/components/layout/MobileNav";

export function AppShell({
  title,
  breadcrumb,
  children,
}: {
  title: string;
  breadcrumb?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, isHydrated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isHydrated && !user) {
      router.replace("/");
    }
  }, [isHydrated, user, router]);

  if (!isHydrated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#111111]">
        <div className="flex items-center gap-3 text-sm text-[#A88B78]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3D3232] border-t-[#9B4546]" />
          Loading RH MINDS workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#111111] text-[#E9DED6] overflow-x-hidden">
      <Sidebar />
      <MobileDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="relative lg:pl-64 flex min-h-screen flex-col">
        <TopHeader
          title={title}
          breadcrumb={breadcrumb}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 pb-24 lg:pb-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
