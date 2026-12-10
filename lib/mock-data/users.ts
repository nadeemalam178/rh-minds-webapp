import type { UserProfile, UserRole } from "@/types";

export const DEMO_USERS: Record<UserRole, UserProfile> = {
  employee: {
    id: "emp-104",
    name: "Aarav Mehta",
    email: "employee@rhminds.demo",
    mobile: "+91 98204 11234",
    role: "employee",
    roleLabel: "Employee",
    title: "Senior Product Designer",
    department: "Product & Design",
    team: "Core Experience",
    employeeCode: "RHM-0104",
    avatarInitials: "AM",
    managerName: "Priya Nair",
    location: "Bengaluru HQ",
    joinedDate: "Mar 14, 2023",
  },
  manager: {
    id: "mgr-021",
    name: "Priya Nair",
    email: "manager@rhminds.demo",
    mobile: "+91 98204 55890",
    role: "manager",
    roleLabel: "Manager",
    title: "Engineering & Design Manager",
    department: "Product & Design",
    team: "Core Experience",
    employeeCode: "RHM-0021",
    avatarInitials: "PN",
    managerName: "Rohan Deshmukh",
    location: "Bengaluru HQ",
    joinedDate: "Aug 02, 2021",
  },
  owner_admin: {
    id: "adm-001",
    name: "Rohan Deshmukh",
    email: "admin@rhminds.demo",
    mobile: "+91 98204 00001",
    role: "owner_admin",
    roleLabel: "Owner Admin",
    title: "Chief Operating Officer",
    department: "Executive Leadership",
    team: "Operations & People",
    employeeCode: "RHM-0001",
    avatarInitials: "RD",
    location: "Bengaluru HQ",
    joinedDate: "Jan 10, 2020",
  },
};

export function findDemoUserByIdentifier(identifier: string): UserProfile | null {
  const normalized = identifier.trim().toLowerCase();
  const users = Object.values(DEMO_USERS);
  return (
    users.find(
      (u) =>
        u.email.toLowerCase() === normalized ||
        u.mobile.replace(/\s+/g, "") === normalized.replace(/\s+/g, "")
    ) ?? null
  );
}
