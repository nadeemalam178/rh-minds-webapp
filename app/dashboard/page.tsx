"use client";

import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { EmployeeDashboard } from "@/components/dashboard/EmployeeDashboard";
import { OwnerAdminDashboard } from "@/components/dashboard/OwnerAdminDashboard";
import { useAuth } from "@/components/providers/auth-provider";

export default function DashboardPage() {
  const { user } = useAuth();

  const pageMeta =
    user?.role === "owner_admin"
      ? { title: "Admin Overview", breadcrumb: "Overview" }
      : { title: "Attendance Home", breadcrumb: "Home" };

  return (
    <AppShell title={pageMeta.title} breadcrumb={pageMeta.breadcrumb}>
      {user?.role === "owner_admin" ? (
        <OwnerAdminDashboard />
      ) : (
        <EmployeeDashboard />
      )}
    </AppShell>
  );
}
