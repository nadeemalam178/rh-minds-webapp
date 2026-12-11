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
import { useSettings } from "@/components/providers/settings-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  ActiveAttendanceSession,
  AttendanceRecord,
  CorrectionRequest,
  CorrectionType,
  GpsCaptureState,
  GpsCoordinate,
  WorkMode,
} from "@/types";

export const REQUIRED_ELAPSED_MINUTES = 540; // 9 hours (breaks included)

const SESSION_KEY = "rhminds_attendance_session_v2";
const CORRECTIONS_KEY = "rhminds_correction_requests_v2";

export const IST_TIMEZONE = "Asia/Kolkata";

function getIstParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: Number(pick("hour")) % 24,
    minute: Number(pick("minute")),
  };
}

export function isCheckInAfter0930(
  date: Date,
  thresholdTime = "09:30"
): boolean {
  const [thStr, tmStr] = thresholdTime.split(":");
  const th = Number(thStr);
  const tm = Number(tmStr);
  const targetH = Number.isFinite(th) ? th : 9;
  const targetM = Number.isFinite(tm) ? tm : 30;
  const { hour, minute } = getIstParts(date);
  // Exactly threshold (e.g. 09:30 IST) is NOT late; strictly after is late
  return hour > targetH || (hour === targetH && minute > targetM);
}

export function formatTimeDisplay(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function getDateKey(date: Date = new Date()): string {
  const { year, month, day } = getIstParts(date);
  return `${year}-${month}-${day}`;
}

function formatDateLabel(dateKey: string): string {
  const dt = new Date(`${dateKey}T00:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return dateKey;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(dt);
}

function formatDayShort(dateKey: string): string {
  const dt = new Date(`${dateKey}T00:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
  }).format(dt);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface OrgAttendanceRow {
  id: string;
  employeeName: string;
  employeeCode: string;
  dateKey: string;
  dateLabel: string;
  checkIn: string;
  checkOut: string;
  totalHours: string;
  workMode: WorkMode;
  status: AttendanceRecord["status"];
}

interface AttendanceContextValue {
  session: ActiveAttendanceSession | null;
  elapsedMinutes: number;
  elapsedSeconds: number;
  remainingMinutes: number;
  isCheckoutEligible: boolean;
  gpsState: GpsCaptureState;
  history: AttendanceRecord[];
  orgHistory: OrgAttendanceRow[];
  corrections: CorrectionRequest[];
  checkIn: (mode: WorkMode) => Promise<{ ok: boolean; error?: string }>;
  checkOut: (allowEarlyIncomplete?: boolean) => Promise<void>;
  submitCorrection: (input: {
    dateKey: string;
    dateLabel: string;
    correctionType: CorrectionType;
    originalSummary: string;
    requestedChange: string;
    reason: string;
    employeeId: string;
    employeeName: string;
    employeeInitials: string;
    team: string;
  }) => void;
  reviewCorrection: (
    id: string,
    decision: "approved" | "rejected",
    reviewerName: string,
    decisionNote: string
  ) => void;
}

const AttendanceContext = createContext<AttendanceContextValue | undefined>(
  undefined
);

function requestPosition(
  options: PositionOptions
): Promise<{ ok: true; pos: GeolocationPosition } | { ok: false; denied: boolean }> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ ok: true, pos }),
      (err) => resolve({ ok: false, denied: err.code === err.PERMISSION_DENIED }),
      options
    );
  });
}

async function captureBrowserGps(): Promise<{
  state: GpsCaptureState;
  coord: GpsCoordinate | null;
}> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) {
    return { state: "unavailable", coord: null };
  }

  // First try high-accuracy GPS (up to 15s for mobile lock)
  let res = await requestPosition({
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0,
  });

  // If high-accuracy times out or is unavailable indoors, fall back to network/Wi-Fi location
  if (!res.ok && !res.denied) {
    res = await requestPosition({
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 0,
    });
  }

  if (res.ok) {
    return {
      state: "captured",
      coord: {
        latitude: Number(res.pos.coords.latitude.toFixed(5)),
        longitude: Number(res.pos.coords.longitude.toFixed(5)),
        accuracy: Math.round(res.pos.coords.accuracy),
        capturedAt: formatTimeDisplay(new Date()),
        source: "browser",
      },
    };
  }

  return {
    state: res.denied ? "permission_denied" : "unavailable",
    coord: null,
  };
}

export function AttendanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isDemo, organizationId, membershipId } = useAuth();
  const { settings } = useSettings();
  const requiredShiftMinutes =
    settings.minimumShiftMinutes > 0
      ? settings.minimumShiftMinutes
      : REQUIRED_ELAPSED_MINUTES;
  const [session, setSession] = useState<ActiveAttendanceSession | null>(null);
  const [gpsState, setGpsState] = useState<GpsCaptureState>(
    "permission_required"
  );
  const [nowMs, setNowMs] = useState<number>(0);
  const [liveHistory, setLiveHistory] = useState<AttendanceRecord[]>([]);
  const [orgHistory, setOrgHistory] = useState<OrgAttendanceRow[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRequest[]>([]);

  const userRole = user?.role;

  const loadFromSupabase = useCallback(async () => {
    if (isDemo || !organizationId) return;
    if (!membershipId && userRole !== "owner_admin") return;
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const todayKey = getDateKey();

      const orgQuery =
        userRole === "owner_admin"
          ? supabase
              .from("attendance_records")
              .select(
                "id, date_key, check_in_at, check_out_at, elapsed_minutes, status, is_late, work_mode, member:organization_memberships!attendance_records_membership_id_fkey(employee_code, profiles!organization_memberships_user_id_fkey(full_name))"
              )
              .eq("organization_id", organizationId)
              .order("date_key", { ascending: false })
              .limit(100)
          : Promise.resolve({ data: null });

      const selfAttQuery = membershipId
        ? supabase
            .from("attendance_records")
            .select("*")
            .eq("organization_id", organizationId)
            .eq("membership_id", membershipId)
            .order("date_key", { ascending: false })
            .limit(60)
        : Promise.resolve({ data: null });

      const [attRes, corRes, orgRes] = await Promise.all([
        selfAttQuery,
        supabase
          .from("attendance_corrections")
          .select(
            "*, member:organization_memberships!attendance_corrections_membership_id_fkey(id, employee_code, profiles!organization_memberships_user_id_fkey(full_name)), reviewer:organization_memberships!attendance_corrections_reviewed_by_membership_id_fkey(profiles!organization_memberships_user_id_fkey(full_name))"
          )
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false }),
        orgQuery,
      ]);

      if (attRes.data) {
        const todayRow = attRes.data.find((r) => r.date_key === todayKey);
        if (todayRow && todayRow.check_in_at) {
          const checkInDt = new Date(todayRow.check_in_at);
          const checkOutDt = todayRow.check_out_at
            ? new Date(todayRow.check_out_at)
            : null;
          const inGps = todayRow.check_in_gps as GpsCoordinate | null;
          const outGps = todayRow.check_out_gps as GpsCoordinate | null;
          const derivedGpsState: GpsCaptureState =
            outGps || inGps ? "captured" : "permission_required";

          setNowMs(Date.now());
          setSession({
            dateKey: todayRow.date_key,
            checkInIso: todayRow.check_in_at,
            checkInDisplay: formatTimeDisplay(checkInDt),
            checkOutIso: todayRow.check_out_at ?? null,
            checkOutDisplay: checkOutDt ? formatTimeDisplay(checkOutDt) : null,
            workMode: (todayRow.work_mode as WorkMode) ?? "Office",
            isLate: Boolean(todayRow.is_late),
            status: !checkOutDt
              ? "active"
              : todayRow.status === "incomplete"
                ? "incomplete"
                : "completed",
            checkInGps: inGps,
            checkOutGps: outGps,
            gpsState: derivedGpsState,
            simulatedOffsetMinutes: 0,
          });
          setGpsState(derivedGpsState);
        } else {
          setSession(null);
        }

        const mappedHistory: AttendanceRecord[] = attRes.data
          .filter((r) => r.date_key !== todayKey)
          .map((r) => {
            const mins = Number(r.elapsed_minutes ?? 0);
            const h = Math.floor(mins / 60);
            const m = mins % 60;
            const inGps = r.check_in_gps as GpsCoordinate | null;
            const mappedStatus: AttendanceRecord["status"] =
              r.status === "late"
                ? "late"
                : r.status === "incomplete"
                  ? "incomplete"
                  : r.status === "absent"
                    ? "absent"
                    : r.status === "weekly_off"
                      ? "weekly_off"
                      : r.status === "holiday"
                        ? "holiday"
                        : "present";
            return {
              id: r.id,
              dateKey: r.date_key,
              date: formatDateLabel(r.date_key),
              day: formatDayShort(r.date_key),
              checkIn: r.check_in_at
                ? formatTimeDisplay(new Date(r.check_in_at))
                : "--",
              checkOut: r.check_out_at
                ? formatTimeDisplay(new Date(r.check_out_at))
                : "--",
              totalHours: `${h}h ${String(m).padStart(2, "0")}m`,
              elapsedMinutes: mins,
              status: mappedStatus,
              workMode: (r.work_mode as WorkMode) ?? "Office",
              location:
                r.work_mode === "Office"
                  ? "Organization HQ"
                  : "Remote · GPS verified",
              gpsSummary: inGps
                ? `${inGps.latitude}° N, ${inGps.longitude}° E (±${inGps.accuracy}m)`
                : "Location not captured",
            };
          });
        setLiveHistory(mappedHistory);
      }

      if (orgRes?.data) {
        setOrgHistory(
          orgRes.data.map((r) => {
            const memberRaw = r.member as unknown;
            const member = (
              Array.isArray(memberRaw) ? memberRaw[0] : memberRaw
            ) as
              | {
                  employee_code?: string;
                  profiles?: { full_name?: string } | { full_name?: string }[];
                }
              | null
              | undefined;
            const profRaw = member?.profiles;
            const prof = (Array.isArray(profRaw) ? profRaw[0] : profRaw) as
              | { full_name?: string }
              | undefined;
            const mins = Number(r.elapsed_minutes ?? 0);
            const h = Math.floor(mins / 60);
            const m = mins % 60;
            const mappedStatus: AttendanceRecord["status"] =
              r.is_late || r.status === "late"
                ? "late"
                : r.status === "incomplete"
                  ? "incomplete"
                  : r.status === "absent"
                    ? "absent"
                    : r.status === "weekly_off"
                      ? "weekly_off"
                      : r.status === "holiday"
                        ? "holiday"
                        : "present";
            return {
              id: r.id,
              employeeName: prof?.full_name ?? "Employee",
              employeeCode: member?.employee_code ?? "—",
              dateKey: r.date_key,
              dateLabel: formatDateLabel(r.date_key),
              checkIn: r.check_in_at
                ? formatTimeDisplay(new Date(r.check_in_at))
                : "--",
              checkOut: r.check_out_at
                ? formatTimeDisplay(new Date(r.check_out_at))
                : "Active",
              totalHours: `${h}h ${String(m).padStart(2, "0")}m`,
              workMode: (r.work_mode as WorkMode) ?? "Office",
              status: mappedStatus,
            };
          })
        );
      }

      if (corRes.data) {
        setCorrections(
          corRes.data.map((c) => {
            const memberRaw = c.member as unknown;
            const member = (Array.isArray(memberRaw) ? memberRaw[0] : memberRaw) as
              | {
                  employee_code?: string;
                  profiles?: { full_name?: string } | { full_name?: string }[];
                }
              | null
              | undefined;
            const memberProfRaw = member?.profiles;
            const memberProf = (
              Array.isArray(memberProfRaw) ? memberProfRaw[0] : memberProfRaw
            ) as { full_name?: string } | undefined;
            const empName =
              memberProf?.full_name || member?.employee_code || "Employee";

            const reviewerRaw = c.reviewer as unknown;
            const reviewer = (
              Array.isArray(reviewerRaw) ? reviewerRaw[0] : reviewerRaw
            ) as
              | { profiles?: { full_name?: string } | { full_name?: string }[] }
              | null
              | undefined;
            const revProfRaw = reviewer?.profiles;
            const revProf = (
              Array.isArray(revProfRaw) ? revProfRaw[0] : revProfRaw
            ) as { full_name?: string } | undefined;

            return {
              id: c.id,
              employeeId: c.membership_id,
              employeeName: empName,
              employeeInitials: getInitials(empName),
              team: "Organization",
              dateKey: c.date_key,
              dateLabel: formatDateLabel(c.date_key),
              correctionType: c.correction_type as CorrectionType,
              originalSummary: c.original_summary,
              requestedChange: c.requested_change,
              reason: c.reason,
              status: c.status as "pending" | "approved" | "rejected",
              submittedAt: formatDateLabel(String(c.created_at).slice(0, 10)),
              reviewedBy: revProf?.full_name,
              reviewedAt: c.reviewed_at
                ? formatDateLabel(String(c.reviewed_at).slice(0, 10))
                : undefined,
              decisionNote: c.decision_note ?? undefined,
            };
          })
        );
      }
    } catch {
      // Keep current state on network failure
    }
  }, [isDemo, organizationId, membershipId, userRole]);

  // Hydrate from localStorage (demo) or Supabase (live)
  useEffect(() => {
    queueMicrotask(() => {
      setNowMs(Date.now());
      if (!isDemo) {
        setSession(null);
        setLiveHistory([]);
        setCorrections([]);
        if (organizationId && (membershipId || userRole === "owner_admin")) {
          void loadFromSupabase();
        }
        return;
      }

      try {
        const savedSession = localStorage.getItem(SESSION_KEY);
        if (savedSession) {
          const parsed = JSON.parse(savedSession) as ActiveAttendanceSession;
          if (parsed.dateKey === getDateKey()) {
            setSession(parsed);
            setGpsState(parsed.gpsState ?? "permission_required");
          }
        }
        const savedCorrections = localStorage.getItem(CORRECTIONS_KEY);
        if (savedCorrections) {
          setCorrections(JSON.parse(savedCorrections) as CorrectionRequest[]);
        }
      } catch {
        // Ignore storage errors
      }
    });
  }, [isDemo, organizationId, membershipId, userRole, loadFromSupabase]);

  // Persist session in demo mode only
  useEffect(() => {
    if (!isDemo) return;
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore
    }
  }, [session, isDemo]);

  // Persist corrections in demo mode only
  useEffect(() => {
    if (!isDemo) return;
    try {
      localStorage.setItem(CORRECTIONS_KEY, JSON.stringify(corrections));
    } catch {
      // Ignore
    }
  }, [corrections, isDemo]);

  // Live 1-second tick while active
  useEffect(() => {
    if (!session || session.status !== "active") return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [session]);

  const elapsedSeconds = useMemo(() => {
    if (!session || nowMs === 0) return 0;
    const endMs =
      session.status === "active"
        ? nowMs
        : session.checkOutIso
          ? new Date(session.checkOutIso).getTime()
          : nowMs;
    const diffSec = Math.max(
      0,
      Math.floor((endMs - new Date(session.checkInIso).getTime()) / 1000)
    );
    return diffSec + session.simulatedOffsetMinutes * 60;
  }, [session, nowMs]);

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const remainingMinutes = Math.max(0, requiredShiftMinutes - elapsedMinutes);
  const isCheckoutEligible = elapsedMinutes >= requiredShiftMinutes;

  const checkIn = useCallback(
    async (mode: WorkMode): Promise<{ ok: boolean; error?: string }> => {
      // Prevent duplicate check-in
      if (session && session.status === "active") {
        return { ok: false, error: "You are already checked in for today." };
      }

      setGpsState("capturing");

      const gpsResult = settings.captureGpsOnEvents
        ? await captureBrowserGps()
        : { state: "unavailable" as GpsCaptureState, coord: null };
      setGpsState(gpsResult.state);

      // Require GPS location before allowing check-in when GPS capture is enabled
      if (
        settings.captureGpsOnEvents &&
        (gpsResult.state !== "captured" || !gpsResult.coord)
      ) {
        return {
          ok: false,
          error:
            gpsResult.state === "permission_denied"
              ? "Location permission denied. Please enable location access in your browser settings to check in."
              : "Could not fetch your location. Please turn on device GPS and try again.",
        };
      }

      const now = new Date();
      const dateKey = getDateKey(now);
      const isLate = isCheckInAfter0930(now, settings.lateThresholdTime);

      const newSession: ActiveAttendanceSession = {
        dateKey,
        checkInIso: now.toISOString(),
        checkInDisplay: formatTimeDisplay(now),
        checkOutIso: null,
        checkOutDisplay: null,
        workMode: mode,
        isLate,
        status: "active",
        checkInGps: gpsResult.coord,
        checkOutGps: null,
        gpsState: gpsResult.state,
        simulatedOffsetMinutes: 0,
      };
      setNowMs(Date.now());
      setSession(newSession);

      if (!isDemo && organizationId && membershipId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) {
          return { ok: false, error: "Attendance service is temporarily unavailable. Please try again." };
        }
        const { error: upsertErr } = await supabase
          .from("attendance_records")
          .upsert(
            {
              organization_id: organizationId,
              membership_id: membershipId,
              date_key: dateKey,
              check_in_at: now.toISOString(),
              work_mode: mode,
              status: isLate ? "late" : "active",
              is_late: isLate,
              elapsed_minutes: 0,
              check_in_gps: gpsResult.coord,
            },
            { onConflict: "membership_id,date_key" }
          );
        if (upsertErr) {
          return { ok: false, error: upsertErr.message };
        }
        await loadFromSupabase();
      }

      return { ok: true };
    },
    [
      session,
      isDemo,
      organizationId,
      membershipId,
      settings.captureGpsOnEvents,
      settings.lateThresholdTime,
      loadFromSupabase,
    ]
  );

  const checkOut = useCallback(
    async (allowEarlyIncomplete = false) => {
      if (!session || session.status !== "active") return;
      if (!isCheckoutEligible && !allowEarlyIncomplete) return;

      setGpsState("capturing");
      const now = new Date();
      const gpsResult = settings.captureGpsOnEvents
        ? await captureBrowserGps()
        : { state: "unavailable" as GpsCaptureState, coord: null };
      setGpsState(gpsResult.state);

      const nextStatus = isCheckoutEligible ? "completed" : "incomplete";
      const dbStatus = isCheckoutEligible
        ? session.isLate
          ? "late"
          : "present"
        : "incomplete";

      setSession((prev) =>
        prev
          ? {
              ...prev,
              checkOutIso: now.toISOString(),
              checkOutDisplay: formatTimeDisplay(now),
              checkOutGps: gpsResult.coord,
              gpsState: gpsResult.state,
              status: nextStatus,
            }
          : null
      );

      if (!isDemo && organizationId && membershipId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        await supabase
          .from("attendance_records")
          .update({
            check_out_at: now.toISOString(),
            check_out_gps: gpsResult.coord,
            elapsed_minutes: elapsedMinutes,
            status: dbStatus,
          })
          .eq("organization_id", organizationId)
          .eq("membership_id", membershipId)
          .eq("date_key", session.dateKey);
        await loadFromSupabase();
      }
    },
    [
      session,
      isCheckoutEligible,
      elapsedMinutes,
      isDemo,
      organizationId,
      membershipId,
      settings.captureGpsOnEvents,
      loadFromSupabase,
    ]
  );

  const submitCorrection = useCallback(
    (input: {
      dateKey: string;
      dateLabel: string;
      correctionType: CorrectionType;
      originalSummary: string;
      requestedChange: string;
      reason: string;
      employeeId: string;
      employeeName: string;
      employeeInitials: string;
      team: string;
    }) => {
      const newReq: CorrectionRequest = {
        id: `cor-${Date.now()}`,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        employeeInitials: input.employeeInitials,
        team: input.team,
        dateKey: input.dateKey,
        dateLabel: input.dateLabel,
        correctionType: input.correctionType,
        originalSummary: input.originalSummary,
        requestedChange: input.requestedChange,
        reason: input.reason,
        status: "pending",
        submittedAt: `Today · ${formatTimeDisplay(new Date())}`,
      };
      setCorrections((prev) => [newReq, ...prev]);

      if (!isDemo && organizationId && membershipId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("attendance_corrections")
          .insert({
            organization_id: organizationId,
            membership_id: membershipId,
            date_key: input.dateKey,
            correction_type: input.correctionType,
            original_summary: input.originalSummary,
            requested_change: input.requestedChange,
            reason: input.reason,
            status: "pending",
          })
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, membershipId, loadFromSupabase]
  );

  const reviewCorrection = useCallback(
    (
      id: string,
      decision: "approved" | "rejected",
      reviewerName: string,
      decisionNote: string
    ) => {
      const resolvedNote =
        decisionNote.trim() ||
        (decision === "approved"
          ? "Verified and approved by manager."
          : "Declined by manager.");

      setCorrections((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: decision,
                reviewedBy: reviewerName,
                reviewedAt: `Today · ${formatTimeDisplay(new Date())}`,
                decisionNote: resolvedNote,
              }
            : item
        )
      );

      if (!isDemo && organizationId && membershipId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("attendance_corrections")
          .update({
            status: decision,
            reviewed_by_membership_id: membershipId,
            reviewed_at: new Date().toISOString(),
            decision_note: resolvedNote,
          })
          .eq("id", id)
          .eq("organization_id", organizationId)
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, membershipId, loadFromSupabase]
  );

  // Merge today's live/completed session into monthly history dynamically
  const history = useMemo(() => {
    const base = liveHistory;
    if (!session) return base;

    const hours = Math.floor(elapsedMinutes / 60);
    const mins = elapsedMinutes % 60;
    const todayRecord: AttendanceRecord = {
      id: "att-today-live",
      dateKey: session.dateKey,
      date: `Today (${formatDateLabel(session.dateKey)})`,
      day: formatDayShort(session.dateKey),
      checkIn: session.checkInDisplay,
      checkOut: session.checkOutDisplay ?? "Active Shift",
      totalHours: `${hours}h ${String(mins).padStart(2, "0")}m`,
      elapsedMinutes,
      status:
        session.status === "incomplete"
          ? "incomplete"
          : session.isLate
            ? "late"
            : "present",
      workMode: session.workMode,
      location:
        session.workMode === "Office"
          ? "Organization HQ"
          : "Remote · GPS verified",
      gpsSummary: session.checkInGps
        ? `${session.checkInGps.latitude}° N, ${session.checkInGps.longitude}° E (±${session.checkInGps.accuracy}m)`
        : "Location not captured",
    };

    return [todayRecord, ...base];
  }, [session, elapsedMinutes, liveHistory]);

  const value = useMemo<AttendanceContextValue>(
    () => ({
      session,
      elapsedMinutes,
      elapsedSeconds,
      remainingMinutes,
      isCheckoutEligible,
      gpsState,
      history,
      orgHistory,
      corrections,
      checkIn,
      checkOut,
      submitCorrection,
      reviewCorrection,
    }),
    [
      session,
      elapsedMinutes,
      elapsedSeconds,
      remainingMinutes,
      isCheckoutEligible,
      gpsState,
      history,
      orgHistory,
      corrections,
      checkIn,
      checkOut,
      submitCorrection,
      reviewCorrection,
    ]
  );

  return (
    <AttendanceContext.Provider value={value}>
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance(): AttendanceContextValue {
  const ctx = useContext(AttendanceContext);
  if (!ctx) {
    throw new Error("useAttendance must be used within an AttendanceProvider");
  }
  return ctx;
}
