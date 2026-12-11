"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { NotificationItem, UserProfile, UserRole } from "@/types";

interface AuthContextValue {
  user: UserProfile | null;
  isHydrated: boolean;
  isDemo: boolean;
  isSuperAdmin: boolean;
  organizationId: string | null;
  membershipId: string | null;
  loginWithSupabase: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  notifications: NotificationItem[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [membershipId, setMembershipId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadLiveSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setIsSuperAdmin(false);
        setOrganizationId(null);
        setMembershipId(null);
        setNotifications([]);
        return;
      }

      const me = (await res.json()) as {
        authenticated: boolean;
        userId: string;
        email: string;
        isSuperAdmin: boolean;
        organizationId: string | null;
        organizationRole: UserRole | null;
        accountStatus: string | null;
      };

      if (
        !me.authenticated ||
        me.accountStatus === "suspended" ||
        me.accountStatus === "deactivated"
      ) {
        setUser(null);
        return;
      }

      const supabase = createSupabaseBrowserClient();
      let fullName = me.email?.split("@")[0] ?? "User";
      let phone = "";
      let memId: string | null = null;
      let empCode = "RHM-LIVE";
      let designation = me.isSuperAdmin
        ? "Platform Super Admin"
        : "Team Member";
      let joinedDate = "";

      if (supabase) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("full_name, phone")
          .eq("id", me.userId)
          .maybeSingle();
        if (prof?.full_name) fullName = prof.full_name;
        if (prof?.phone) phone = prof.phone;

        if (me.organizationId) {
          const { data: mem } = await supabase
            .from("organization_memberships")
            .select("id, employee_code, designation, joining_date")
            .eq("organization_id", me.organizationId)
            .eq("user_id", me.userId)
            .maybeSingle();
          if (mem) {
            memId = mem.id;
            empCode = mem.employee_code;
            designation = mem.designation;
            joinedDate = mem.joining_date;
          }
        }
      }

      const effectiveRole: UserRole =
        me.organizationRole === "owner_admin" || me.isSuperAdmin
          ? "owner_admin"
          : "employee";
      const roleLabel = effectiveRole === "owner_admin" ? "Admin" : "Employee";
      const displayName = effectiveRole === "owner_admin" ? "Admin" : fullName;

      setIsSuperAdmin(me.isSuperAdmin);
      setOrganizationId(me.organizationId);
      setMembershipId(memId);
      setUser({
        id: memId ?? me.userId,
        name: displayName,
        email: me.email,
        mobile: phone,
        role: effectiveRole,
        roleLabel,
        title: effectiveRole === "owner_admin" ? "Administrator" : designation,
        department: me.organizationId ? "Organization Member" : "Platform",
        team: "Assigned Team",
        employeeCode: empCode,
        avatarInitials: effectiveRole === "owner_admin" ? "AD" : getInitials(displayName),
        location: "Workspace",
        joinedDate,
      });
      setNotifications([]);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      void loadLiveSession().finally(() => {
        if (active) setIsHydrated(true);
      });
    });

    const supabase = createSupabaseBrowserClient();
    const sub = supabase?.auth.onAuthStateChange(() => {
      loadLiveSession();
    });

    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, [loadLiveSession]);

  const loginWithSupabase = useCallback(
    async (email: string, password: string) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        return { ok: false, error: "Sign-in service is temporarily unavailable. Please contact your administrator." };
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      await loadLiveSession();
      return { ok: true };
    },
    [loadLiveSession]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    const supabase = createSupabaseBrowserClient();
    await supabase?.auth.signOut();
    setUser(null);
    setIsSuperAdmin(false);
    setOrganizationId(null);
    setMembershipId(null);
    setNotifications([]);
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isHydrated,
      isDemo: false,
      isSuperAdmin,
      organizationId,
      membershipId,
      loginWithSupabase,
      logout,
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
    }),
    [
      user,
      isHydrated,
      isSuperAdmin,
      organizationId,
      membershipId,
      loginWithSupabase,
      logout,
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
