import type { UserRole } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  group: "Workspace" | "Administration";
  icon:
    | "home"
    | "dashboard"
    | "clock"
    | "calendar"
    | "users"
    | "check-square"
    | "user"
    | "settings";
}

const EMPLOYEE_NAV: NavItem[] = [
  { label: "Home", href: "/dashboard", group: "Workspace", icon: "home" },
  { label: "Attendance", href: "/dashboard/attendance", group: "Workspace", icon: "clock" },
  { label: "Leave", href: "/dashboard/leave", group: "Workspace", icon: "calendar" },
  { label: "Profile", href: "/dashboard/profile", group: "Workspace", icon: "user" },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", group: "Workspace", icon: "dashboard" },
  { label: "Employees", href: "/dashboard/employees", group: "Administration", icon: "users" },
  { label: "Attendance", href: "/dashboard/attendance", group: "Workspace", icon: "clock" },
  { label: "Leave Approvals", href: "/dashboard/leave-approvals", group: "Administration", icon: "check-square" },
  { label: "Settings", href: "/dashboard/settings", group: "Administration", icon: "settings" },
  { label: "Profile", href: "/dashboard/profile", group: "Workspace", icon: "user" },
];

export const ROLE_NAVIGATION: Record<UserRole, NavItem[]> = {
  employee: EMPLOYEE_NAV,
  manager: EMPLOYEE_NAV,
  owner_admin: ADMIN_NAV,
};

export const MOBILE_PRIMARY_NAV: Record<UserRole, NavItem[]> = {
  employee: EMPLOYEE_NAV,
  manager: EMPLOYEE_NAV,
  owner_admin: [
    { label: "Overview", href: "/dashboard", group: "Workspace", icon: "dashboard" },
    { label: "Employees", href: "/dashboard/employees", group: "Administration", icon: "users" },
    { label: "Attendance", href: "/dashboard/attendance", group: "Workspace", icon: "clock" },
    { label: "Leave", href: "/dashboard/leave-approvals", group: "Administration", icon: "check-square" },
    { label: "Settings", href: "/dashboard/settings", group: "Administration", icon: "settings" },
  ],
};
