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
import type {
  AnnouncementAcknowledgement,
  AnnouncementAuditEntry,
  AnnouncementCategory,
  AnnouncementRecord,
  AnnouncementStatus,
  AnnouncementTargetScope,
  DirectoryEmployee,
  UserRole,
} from "@/types";

const STORAGE_KEY = "rhminds_announcements_v5";

interface AnnouncementsContextValue {
  announcements: AnnouncementRecord[];
  getVisibleAnnouncements: (
    role: UserRole,
    employee?: DirectoryEmployee
  ) => AnnouncementRecord[];
  markAnnouncementRead: (id: string, employeeId: string) => void;
  acknowledgeAnnouncement: (
    id: string,
    employeeId: string,
    employeeName: string
  ) => void;
  createAnnouncement: (input: {
    title: string;
    summary: string;
    body: string;
    category: AnnouncementCategory;
    priority: "normal" | "important" | "urgent";
    pinned: boolean;
    status: AnnouncementStatus;
    scheduledFor?: string;
    targetScope: AnnouncementTargetScope;
    targetIds: string[];
    requiresAcknowledgement: boolean;
    authorId: string;
    authorName: string;
  }) => { ok: boolean; error?: string };
  updateAnnouncement: (
    id: string,
    patch: Partial<
      Pick<
        AnnouncementRecord,
        | "title"
        | "summary"
        | "body"
        | "category"
        | "priority"
        | "pinned"
        | "status"
        | "scheduledFor"
        | "targetScope"
        | "targetIds"
        | "requiresAcknowledgement"
      >
    >,
    editorName: string
  ) => void;
  archiveAnnouncement: (id: string, actorName: string) => void;
  publishAnnouncement: (id: string, actorName: string) => void;
}

const AnnouncementsContext = createContext<
  AnnouncementsContextValue | undefined
>(undefined);

function formatNowFull(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}

export function AnnouncementsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isDemo, organizationId } = useAuth();
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const loadFromSupabase = useCallback(async () => {
    if (isDemo || !organizationId) return;
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const [annRes, ackRes] = await Promise.all([
        supabase
          .from("announcements")
          .select(
            "*, author:organization_memberships!announcements_created_by_membership_id_fkey(id, profiles!organization_memberships_user_id_fkey(full_name))"
          )
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false }),
        supabase
          .from("announcement_acknowledgements")
          .select(
            "announcement_id, membership_id, read_at, acknowledged_at, member:organization_memberships!announcement_acknowledgements_membership_id_fkey(profiles!organization_memberships_user_id_fkey(full_name))"
          )
          .eq("organization_id", organizationId),
      ]);

      const readMap = new Map<string, string[]>();
      const ackMap = new Map<string, AnnouncementAcknowledgement[]>();
      for (const row of ackRes.data ?? []) {
        const reads = readMap.get(row.announcement_id) ?? [];
        reads.push(row.membership_id);
        readMap.set(row.announcement_id, reads);

        if (row.acknowledged_at) {
          const memberRaw = row.member as unknown;
          const member = (
            Array.isArray(memberRaw) ? memberRaw[0] : memberRaw
          ) as
            | { profiles?: { full_name?: string } | { full_name?: string }[] }
            | null
            | undefined;
          const profRaw = member?.profiles;
          const prof = (
            Array.isArray(profRaw) ? profRaw[0] : profRaw
          ) as { full_name?: string } | undefined;

          const acks = ackMap.get(row.announcement_id) ?? [];
          acks.push({
            employeeId: row.membership_id,
            employeeName: prof?.full_name ?? "Team Member",
            acknowledgedAt: formatNowFull(row.acknowledged_at),
          });
          ackMap.set(row.announcement_id, acks);
        }
      }

      if (annRes.data) {
        setAnnouncements(
          annRes.data.map((a) => {
            const authorRaw = a.author as unknown;
            const author = (
              Array.isArray(authorRaw) ? authorRaw[0] : authorRaw
            ) as
              | { profiles?: { full_name?: string } | { full_name?: string }[] }
              | null
              | undefined;
            const profRaw = author?.profiles;
            const prof = (
              Array.isArray(profRaw) ? profRaw[0] : profRaw
            ) as { full_name?: string } | undefined;

            return {
              id: a.id,
              title: a.title,
              summary: a.summary,
              body: a.body,
              category: a.category as AnnouncementCategory,
              priority: a.priority as "normal" | "important" | "urgent",
              pinned: Boolean(a.pinned),
              status: a.status as AnnouncementStatus,
              scheduledFor: a.scheduled_for ?? undefined,
              publishedAt: a.published_at
                ? formatNowFull(a.published_at)
                : undefined,
              archivedAt: a.archived_at
                ? formatNowFull(a.archived_at)
                : undefined,
              createdById: a.created_by_membership_id ?? "",
              createdByName: prof?.full_name ?? "Owner Admin",
              createdAt: formatNowFull(a.created_at),
              updatedAt: formatNowFull(a.updated_at),
              targetScope: a.target_scope as AnnouncementTargetScope,
              targetIds: Array.isArray(a.target_ids)
                ? (a.target_ids as string[])
                : [],
              requiresAcknowledgement: Boolean(a.requires_acknowledgement),
              readBy: readMap.get(a.id) ?? [],
              acknowledgedBy: ackMap.get(a.id) ?? [],
              auditTrail: Array.isArray(a.audit_trail)
                ? (a.audit_trail as AnnouncementAuditEntry[])
                : [],
            };
          })
        );
      }
    } catch {
      // Keep current state on network failure
    }
  }, [isDemo, organizationId]);

  useEffect(() => {
    if (!isDemo) {
      queueMicrotask(() => {
        setAnnouncements([]);
        if (organizationId) {
          void loadFromSupabase().finally(() => setHydrated(true));
        } else {
          setHydrated(true);
        }
      });
      return;
    }

    queueMicrotask(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AnnouncementRecord[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setAnnouncements(parsed);
          }
        }
      } catch {
        // Safe fallback to initial mock data
      } finally {
        setHydrated(true);
      }
    });
  }, [isDemo, organizationId, loadFromSupabase]);

  useEffect(() => {
    if (!hydrated || !isDemo) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(announcements));
    } catch {
      // Ignore storage quota errors
    }
  }, [announcements, hydrated, isDemo]);

  const getVisibleAnnouncements = useCallback(
    (role: UserRole, employee?: DirectoryEmployee) => {
      if (role === "owner_admin") return announcements;

      return announcements.filter((ann) => {
        if (ann.status !== "published") return false;
        if (ann.targetScope === "organization") return true;
        if (!employee) return false;
        if (ann.targetScope === "department") {
          return ann.targetIds.includes(employee.departmentId);
        }
        if (ann.targetScope === "team") {
          return Boolean(
            employee.teamId && ann.targetIds.includes(employee.teamId)
          );
        }
        if (ann.targetScope === "employees") {
          return ann.targetIds.includes(employee.id);
        }
        return false;
      });
    },
    [announcements]
  );

  const markAnnouncementRead = useCallback(
    (id: string, employeeId: string) => {
      setAnnouncements((prev) =>
        prev.map((ann) =>
          ann.id === id && !ann.readBy.includes(employeeId)
            ? { ...ann, readBy: [...ann.readBy, employeeId] }
            : ann
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase.from("announcement_acknowledgements").upsert(
          {
            announcement_id: id,
            membership_id: employeeId,
            organization_id: organizationId,
            read_at: new Date().toISOString(),
          },
          { onConflict: "announcement_id,membership_id" }
        );
      }
    },
    [isDemo, organizationId]
  );

  const acknowledgeAnnouncement = useCallback(
    (id: string, employeeId: string, employeeName: string) => {
      setAnnouncements((prev) =>
        prev.map((ann) => {
          if (ann.id !== id) return ann;
          const already = ann.acknowledgedBy.some(
            (a) => a.employeeId === employeeId
          );
          if (already) return ann;
          return {
            ...ann,
            readBy: ann.readBy.includes(employeeId)
              ? ann.readBy
              : [...ann.readBy, employeeId],
            acknowledgedBy: [
              ...ann.acknowledgedBy,
              {
                employeeId,
                employeeName,
                acknowledgedAt: formatNowFull(),
              },
            ],
          };
        })
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const nowIso = new Date().toISOString();
        void supabase
          .from("announcement_acknowledgements")
          .upsert(
            {
              announcement_id: id,
              membership_id: employeeId,
              organization_id: organizationId,
              read_at: nowIso,
              acknowledged_at: nowIso,
            },
            { onConflict: "announcement_id,membership_id" }
          )
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const createAnnouncement = useCallback<
    AnnouncementsContextValue["createAnnouncement"]
  >(
    (input) => {
      if (!input.title.trim() || !input.body.trim()) {
        return { ok: false, error: "Title and message body are required." };
      }
      const now = formatNowFull();
      const id =
        !isDemo && typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `ann-${Date.now()}`;
      const summary = input.summary.trim() || input.body.trim().slice(0, 110);
      const auditTrail: AnnouncementAuditEntry[] = [
        {
          action:
            input.status === "published"
              ? "Created & Published"
              : input.status === "scheduled"
                ? `Scheduled (${input.scheduledFor ?? "upcoming"})`
                : "Saved as Draft",
          by: input.authorName,
          at: now,
        },
      ];

      const newAnn: AnnouncementRecord = {
        id,
        title: input.title.trim(),
        summary,
        body: input.body.trim(),
        category: input.category,
        priority: input.priority,
        pinned: input.pinned,
        status: input.status,
        scheduledFor: input.scheduledFor,
        publishedAt: input.status === "published" ? now : undefined,
        createdById: input.authorId,
        createdByName: input.authorName,
        createdAt: now,
        updatedAt: now,
        targetScope: input.targetScope,
        targetIds: input.targetIds,
        requiresAcknowledgement: input.requiresAcknowledgement,
        readBy: [input.authorId],
        acknowledgedBy: [],
        auditTrail,
      };

      setAnnouncements((prev) => [newAnn, ...prev]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("announcements")
            .insert({
              id,
              organization_id: organizationId,
              title: input.title.trim(),
              summary,
              body: input.body.trim(),
              category: input.category,
              priority: input.priority,
              pinned: input.pinned,
              status: input.status,
              scheduled_for: input.scheduledFor || null,
              published_at:
                input.status === "published" ? new Date().toISOString() : null,
              created_by_membership_id: input.authorId || null,
              target_scope: input.targetScope,
              target_ids: input.targetIds,
              requires_acknowledgement: input.requiresAcknowledgement,
              audit_trail: auditTrail,
            })
            .then(() => {
              void loadFromSupabase();
            });
        }
      }

      return { ok: true };
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const updateAnnouncement = useCallback<
    AnnouncementsContextValue["updateAnnouncement"]
  >(
    (id, patch, editorName) => {
      const now = formatNowFull();
      const target = announcements.find((a) => a.id === id);
      const nextTrail: AnnouncementAuditEntry[] = [
        ...(target?.auditTrail ?? []),
        { action: "Edited", by: editorName, at: now },
      ];

      setAnnouncements((prev) =>
        prev.map((ann) =>
          ann.id === id
            ? {
                ...ann,
                ...patch,
                updatedAt: now,
                publishedAt:
                  patch.status === "published" && !ann.publishedAt
                    ? now
                    : ann.publishedAt,
                auditTrail: nextTrail,
              }
            : ann
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const dbPatch: Record<string, unknown> = {
          audit_trail: nextTrail,
        };
        if (patch.title !== undefined) dbPatch.title = patch.title;
        if (patch.summary !== undefined) dbPatch.summary = patch.summary;
        if (patch.body !== undefined) dbPatch.body = patch.body;
        if (patch.category !== undefined) dbPatch.category = patch.category;
        if (patch.priority !== undefined) dbPatch.priority = patch.priority;
        if (patch.pinned !== undefined) dbPatch.pinned = patch.pinned;
        if (patch.status !== undefined) {
          dbPatch.status = patch.status;
          if (patch.status === "published" && !target?.publishedAt) {
            dbPatch.published_at = new Date().toISOString();
          }
        }
        if (patch.scheduledFor !== undefined)
          dbPatch.scheduled_for = patch.scheduledFor || null;
        if (patch.targetScope !== undefined)
          dbPatch.target_scope = patch.targetScope;
        if (patch.targetIds !== undefined) dbPatch.target_ids = patch.targetIds;
        if (patch.requiresAcknowledgement !== undefined)
          dbPatch.requires_acknowledgement = patch.requiresAcknowledgement;

        void supabase
          .from("announcements")
          .update(dbPatch)
          .eq("id", id)
          .eq("organization_id", organizationId)
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [announcements, isDemo, organizationId, loadFromSupabase]
  );

  const archiveAnnouncement = useCallback(
    (id: string, actorName: string) => {
      const now = formatNowFull();
      const target = announcements.find((a) => a.id === id);
      const nextTrail: AnnouncementAuditEntry[] = [
        ...(target?.auditTrail ?? []),
        { action: "Archived", by: actorName, at: now },
      ];

      setAnnouncements((prev) =>
        prev.map((ann) =>
          ann.id === id
            ? {
                ...ann,
                status: "archived",
                pinned: false,
                archivedAt: now,
                updatedAt: now,
                auditTrail: nextTrail,
              }
            : ann
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("announcements")
          .update({
            status: "archived",
            pinned: false,
            archived_at: new Date().toISOString(),
            audit_trail: nextTrail,
          })
          .eq("id", id)
          .eq("organization_id", organizationId)
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [announcements, isDemo, organizationId, loadFromSupabase]
  );

  const publishAnnouncement = useCallback(
    (id: string, actorName: string) => {
      const now = formatNowFull();
      const target = announcements.find((a) => a.id === id);
      const nextTrail: AnnouncementAuditEntry[] = [
        ...(target?.auditTrail ?? []),
        { action: "Published", by: actorName, at: now },
      ];

      setAnnouncements((prev) =>
        prev.map((ann) =>
          ann.id === id
            ? {
                ...ann,
                status: "published",
                publishedAt: now,
                updatedAt: now,
                auditTrail: nextTrail,
              }
            : ann
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("announcements")
          .update({
            status: "published",
            published_at: new Date().toISOString(),
            audit_trail: nextTrail,
          })
          .eq("id", id)
          .eq("organization_id", organizationId)
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [announcements, isDemo, organizationId, loadFromSupabase]
  );

  const value = useMemo<AnnouncementsContextValue>(
    () => ({
      announcements,
      getVisibleAnnouncements,
      markAnnouncementRead,
      acknowledgeAnnouncement,
      createAnnouncement,
      updateAnnouncement,
      archiveAnnouncement,
      publishAnnouncement,
    }),
    [
      announcements,
      getVisibleAnnouncements,
      markAnnouncementRead,
      acknowledgeAnnouncement,
      createAnnouncement,
      updateAnnouncement,
      archiveAnnouncement,
      publishAnnouncement,
    ]
  );

  return (
    <AnnouncementsContext.Provider value={value}>
      {children}
    </AnnouncementsContext.Provider>
  );
}

export function useAnnouncements(): AnnouncementsContextValue {
  const ctx = useContext(AnnouncementsContext);
  if (!ctx) {
    throw new Error(
      "useAnnouncements must be used within an AnnouncementsProvider"
    );
  }
  return ctx;
}
