"use client";

import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AttendanceExperience } from "@/components/attendance/AttendanceExperience";

export default function AttendancePage() {
  return (
    <AppShell title="Attendance" breadcrumb="Attendance">
      <AttendanceExperience />
    </AppShell>
  );
}
