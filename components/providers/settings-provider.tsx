"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { OrganizationSettings } from "@/types";

const STORAGE_KEY = "rhminds_settings_v6";

export const LIVE_DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettings = {
  companyName: "RH MINDS",
  legalName: "",
  logoUrl: "",
  tagline: "Smart Attendance & Workforce Management",
  headquarters: "",
  address: "",
  website: "",
  timezone: "Asia/Kolkata",
  currency: "INR",
  contactEmail: "",
  contactPhone: "",
  organizationStatus: "active",
  shiftStartTime: "09:00",
  lateThresholdTime: "09:30",
  minimumShiftMinutes: 540,
  includeBreaksInShift: true,
  weeklyOffDay: "Sunday",
  allowRemoteCheckIn: true,
  captureGpsOnEvents: true,
  reservedGeofenceRadiusMeters: 150,
  allowEmployeeDirectoryView: true,
  allowManagerLeaveApproval: true,
  allowManagerCorrectionReview: true,
  emailDigestEnabled: true,
  attendanceRemindersEnabled: true,
  leaveDecisionAlertsEnabled: true,
  announcementPushEnabled: true,
  compactTables: false,
  dateFormat: "MMM DD, YYYY",
  lastUpdatedAt: "",
  lastUpdatedBy: "",
};

export const DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettings = {
  companyName: "RH MINDS Technologies Pvt. Ltd.",
  tagline: "Smart Attendance & Workforce Management",
  headquarters: "Bengaluru HQ, India",
  timezone: "Asia/Kolkata (IST, UTC+05:30)",
  contactEmail: "ops@rhminds.demo",
  shiftStartTime: "09:00",
  lateThresholdTime: "09:30",
  minimumShiftMinutes: 540,
  includeBreaksInShift: true,
  weeklyOffDay: "Sunday",
  allowRemoteCheckIn: true,
  captureGpsOnEvents: true,
  reservedGeofenceRadiusMeters: 150,
  allowEmployeeDirectoryView: true,
  allowManagerLeaveApproval: true,
  allowManagerCorrectionReview: true,
  emailDigestEnabled: true,
  attendanceRemindersEnabled: true,
  leaveDecisionAlertsEnabled: true,
  announcementPushEnabled: true,
  compactTables: false,
  dateFormat: "MMM DD, YYYY",
  lastUpdatedAt: "Dec 08, 2026 · 09:00 AM",
  lastUpdatedBy: "Rohan Deshmukh",
};

interface SettingsContextValue {
  settings: OrganizationSettings;
  updateSettings: (
    patch: Partial<OrganizationSettings>,
    updatedBy: string
  ) => void;
  resetSettings: (updatedBy: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);

function formatNow(): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date());
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { isDemo, organizationId } = useAuth();
  const [settings, setSettings] = useState<OrganizationSettings>(
    isDemo ? DEFAULT_ORGANIZATION_SETTINGS : LIVE_DEFAULT_ORGANIZATION_SETTINGS
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (isDemo) {
      queueMicrotask(() => {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<OrganizationSettings>;
            setSettings((prev) => ({ ...prev, ...parsed }));
          }
        } catch {
          // Safe fallback
        } finally {
          setHydrated(true);
        }
      });
      return;
    }

    if (!organizationId) {
      queueMicrotask(() => setHydrated(true));
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      queueMicrotask(() => setHydrated(true));
      return;
    }

    supabase
      .from("organizations")
      .select("name, status, contact_email, contact_phone, metadata, settings")
      .eq("id", organizationId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const s =
            data.settings && typeof data.settings === "object"
              ? (data.settings as Partial<OrganizationSettings>)
              : {};
          const m =
            data.metadata && typeof data.metadata === "object"
              ? (data.metadata as Record<string, string | undefined>)
              : {};
          setSettings((prev) => ({
            ...prev,
            ...s,
            companyName: s.companyName || data.name || prev.companyName,
            contactEmail: s.contactEmail || data.contact_email || "",
            contactPhone: s.contactPhone || data.contact_phone || "",
            legalName: s.legalName || m.legal_name || "",
            logoUrl: s.logoUrl || m.logo_url || "",
            address: s.address || m.address || "",
            website: s.website || m.website || "",
            currency: s.currency || m.currency || "INR",
            timezone: s.timezone || m.timezone || "Asia/Kolkata",
            organizationStatus: data.status || "active",
          }));
        }
        setHydrated(true);
      });
  }, [isDemo, organizationId]);

  useEffect(() => {
    if (!hydrated || !isDemo) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings, hydrated, isDemo]);

  const updateSettings = useCallback(
    (patch: Partial<OrganizationSettings>, updatedBy: string) => {
      setSettings((prev) => {
        const next: OrganizationSettings = {
          ...prev,
          ...patch,
          lastUpdatedAt: formatNow(),
          lastUpdatedBy: updatedBy,
        };
        if (!isDemo && organizationId) {
          const supabase = createSupabaseBrowserClient();
          supabase
            ?.from("organizations")
            .update({
              settings: next,
              name: next.companyName || "RH MINDS",
              contact_email: next.contactEmail || null,
              contact_phone: next.contactPhone || null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", organizationId)
            .then(() => {});
        }
        return next;
      });
    },
    [isDemo, organizationId]
  );

  const resetSettings = useCallback(
    (updatedBy: string) => {
      const base = isDemo
        ? DEFAULT_ORGANIZATION_SETTINGS
        : LIVE_DEFAULT_ORGANIZATION_SETTINGS;
      const next: OrganizationSettings = {
        ...base,
        lastUpdatedAt: formatNow(),
        lastUpdatedBy: updatedBy,
      };
      setSettings(next);
      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        supabase
          ?.from("organizations")
          .update({ settings: next })
          .eq("id", organizationId)
          .then(() => {});
      }
    },
    [isDemo, organizationId]
  );

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, updateSettings, resetSettings }),
    [settings, updateSettings, resetSettings]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return ctx;
}
