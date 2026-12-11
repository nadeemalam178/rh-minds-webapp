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
import { useWorkforce } from "@/components/providers/workforce-provider";
import type {
  ChatMessage,
  Conversation,
  DirectoryEmployee,
  MessageAttachment,
  UserRole,
} from "@/types";

const STORAGE_KEY = "rhminds_messages_v5";

interface MessagesSnapshot {
  conversations: Conversation[];
  messages: ChatMessage[];
}

interface MessagesContextValue {
  conversations: Conversation[];
  messages: ChatMessage[];
  getPermittedConversations: (
    userId: string,
    role: UserRole
  ) => Conversation[];
  getPermittedContacts: (
    userId: string,
    role: UserRole
  ) => DirectoryEmployee[];
  getMessagesForConversation: (conversationId: string) => ChatMessage[];
  getUnreadCountForConversation: (
    conversationId: string,
    userId: string
  ) => number;
  getTotalUnreadCount: (userId: string, role: UserRole) => number;
  createDirectConversation: (
    creatorId: string,
    targetUserId: string
  ) => { ok: boolean; conversationId?: string; error?: string };
  createGroupConversation: (
    creatorId: string,
    name: string,
    participantIds: string[]
  ) => { ok: boolean; conversationId?: string; error?: string };
  sendMessage: (input: {
    conversationId: string;
    senderId: string;
    senderName: string;
    senderInitials: string;
    body: string;
    attachment?: MessageAttachment;
  }) => { ok: boolean; error?: string };
  markConversationRead: (conversationId: string, userId: string) => void;
  markConversationUnread: (conversationId: string, userId: string) => void;
  renameGroupConversation: (conversationId: string, name: string) => void;
  addParticipantToGroup: (conversationId: string, employeeId: string) => void;
  removeParticipantFromGroup: (
    conversationId: string,
    employeeId: string
  ) => void;
}

const MessagesContext = createContext<MessagesContextValue | undefined>(
  undefined
);

function formatNowShort(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}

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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MessagesProvider({ children }: { children: React.ReactNode }) {
  const { isDemo, organizationId, membershipId } = useAuth();
  const { employees } = useWorkforce();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const loadFromSupabase = useCallback(async () => {
    if (isDemo || !organizationId || !membershipId) return;
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const [convRes, partRes, msgRes, readRes] = await Promise.all([
        supabase
          .from("conversations")
          .select("*")
          .eq("organization_id", organizationId)
          .order("updated_at", { ascending: false }),
        supabase
          .from("conversation_participants")
          .select("conversation_id, membership_id")
          .eq("organization_id", organizationId),
        supabase
          .from("messages")
          .select("*")
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: true }),
        supabase
          .from("message_reads")
          .select("message_id, membership_id")
          .eq("organization_id", organizationId),
      ]);

      const participantsByConv = new Map<string, string[]>();
      for (const row of partRes.data ?? []) {
        const list = participantsByConv.get(row.conversation_id) ?? [];
        list.push(row.membership_id);
        participantsByConv.set(row.conversation_id, list);
      }

      if (convRes.data) {
        setConversations(
          convRes.data.map((c) => ({
            id: c.id,
            type: c.type as "direct" | "group",
            name: c.name ?? undefined,
            participantIds: participantsByConv.get(c.id) ?? [],
            createdBy: c.created_by_membership_id,
            createdAt: formatNowFull(c.created_at),
            updatedAt: formatNowFull(c.updated_at),
          }))
        );
      }

      const readsByMsg = new Map<string, string[]>();
      for (const r of readRes.data ?? []) {
        const list = readsByMsg.get(r.message_id) ?? [];
        list.push(r.membership_id);
        readsByMsg.set(r.message_id, list);
      }

      if (msgRes.data) {
        setMessages(
          msgRes.data.map((m) => {
            const sender = employees.find(
              (e) => e.id === m.sender_membership_id
            );
            const senderName = sender?.fullName ?? "Team Member";
            const reads = readsByMsg.get(m.id) ?? [];
            if (!reads.includes(m.sender_membership_id)) {
              reads.push(m.sender_membership_id);
            }
            return {
              id: m.id,
              conversationId: m.conversation_id,
              senderId: m.sender_membership_id,
              senderName,
              senderInitials: sender?.avatarInitials ?? getInitials(senderName),
              body: m.body,
              createdAt: formatNowShort(m.created_at),
              attachment: (m.attachment as MessageAttachment | null) ?? undefined,
              readBy: reads,
            };
          })
        );
      }
    } catch {
      // Keep current state on network failure
    }
  }, [isDemo, organizationId, membershipId, employees]);

  useEffect(() => {
    if (!isDemo) {
      queueMicrotask(() => {
        setConversations([]);
        setMessages([]);
        if (organizationId && membershipId) {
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
          const parsed = JSON.parse(raw) as Partial<MessagesSnapshot>;
          if (
            Array.isArray(parsed.conversations) &&
            Array.isArray(parsed.messages)
          ) {
            setConversations(parsed.conversations);
            setMessages(parsed.messages);
          }
        }
      } catch {
        // Safe fallback to initial mock data on malformed JSON
      } finally {
        setHydrated(true);
      }
    });
  }, [isDemo, organizationId, membershipId, loadFromSupabase]);

  // Supabase Realtime subscription for live messaging
  useEffect(() => {
    if (isDemo || !organizationId || !membershipId) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`org-messages-${organizationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `organization_id=eq.${organizationId}`,
        },
        () => {
          void loadFromSupabase();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "message_reads",
          filter: `organization_id=eq.${organizationId}`,
        },
        () => {
          void loadFromSupabase();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isDemo, organizationId, membershipId, loadFromSupabase]);

  useEffect(() => {
    if (!hydrated || !isDemo) return;
    try {
      const payload: MessagesSnapshot = { conversations, messages };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations, messages, hydrated, isDemo]);

  const getPermittedConversations = useCallback(
    (userId: string, role: UserRole) => {
      return conversations.filter((c) => {
        if (role === "owner_admin") return true;
        return c.participantIds.includes(userId);
      });
    },
    [conversations]
  );

  const getPermittedContacts = useCallback(
    (userId: string, role: UserRole) => {
      const active = employees.filter(
        (e) => e.status === "active" && e.id !== userId
      );
      if (role === "owner_admin") return active;
      if (role === "manager") {
        return active.filter(
          (e) =>
            e.managerId === userId ||
            e.role === "manager" ||
            e.role === "owner_admin"
        );
      }
      const me = employees.find((e) => e.id === userId);
      return active.filter(
        (e) =>
          e.id === me?.managerId ||
          e.departmentId === me?.departmentId ||
          e.role === "manager"
      );
    },
    [employees]
  );

  const getMessagesForConversation = useCallback(
    (conversationId: string) =>
      messages.filter((m) => m.conversationId === conversationId),
    [messages]
  );

  const getUnreadCountForConversation = useCallback(
    (conversationId: string, userId: string) =>
      messages.filter(
        (m) => m.conversationId === conversationId && !m.readBy.includes(userId)
      ).length,
    [messages]
  );

  const getTotalUnreadCount = useCallback(
    (userId: string, role: UserRole) => {
      const permittedIds = new Set(
        getPermittedConversations(userId, role).map((c) => c.id)
      );
      return messages.filter(
        (m) => permittedIds.has(m.conversationId) && !m.readBy.includes(userId)
      ).length;
    },
    [getPermittedConversations, messages]
  );

  const createDirectConversation = useCallback<
    MessagesContextValue["createDirectConversation"]
  >(
    (creatorId, targetUserId) => {
      if (!targetUserId || creatorId === targetUserId) {
        return { ok: false, error: "Select a valid colleague." };
      }
      const existing = conversations.find(
        (c) =>
          c.type === "direct" &&
          c.participantIds.length === 2 &&
          c.participantIds.includes(creatorId) &&
          c.participantIds.includes(targetUserId)
      );
      if (existing) {
        return { ok: true, conversationId: existing.id };
      }

      const id =
        !isDemo && typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `conv-dm-${Date.now()}`;
      const now = formatNowFull();
      const newConv: Conversation = {
        id,
        type: "direct",
        participantIds: [creatorId, targetUserId],
        createdBy: creatorId,
        createdAt: now,
        updatedAt: now,
      };
      setConversations((prev) => [newConv, ...prev]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("conversations")
            .insert({
              id,
              organization_id: organizationId,
              type: "direct",
              created_by_membership_id: creatorId,
            })
            .then(() =>
              supabase.from("conversation_participants").insert([
                {
                  organization_id: organizationId,
                  conversation_id: id,
                  membership_id: creatorId,
                },
                {
                  organization_id: organizationId,
                  conversation_id: id,
                  membership_id: targetUserId,
                },
              ])
            )
            .then(() => {
              void loadFromSupabase();
            });
        }
      }

      return { ok: true, conversationId: id };
    },
    [conversations, isDemo, organizationId, loadFromSupabase]
  );

  const createGroupConversation = useCallback<
    MessagesContextValue["createGroupConversation"]
  >(
    (creatorId, name, participantIds) => {
      const cleanName = name.trim();
      if (!cleanName) {
        return { ok: false, error: "Group name is required." };
      }
      const uniqueParticipants = Array.from(
        new Set([creatorId, ...participantIds])
      );
      if (uniqueParticipants.length < 2) {
        return {
          ok: false,
          error: "Select at least one participant for the group.",
        };
      }

      const id =
        !isDemo && typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `conv-grp-${Date.now()}`;
      const now = formatNowFull();
      const newConv: Conversation = {
        id,
        type: "group",
        name: cleanName,
        participantIds: uniqueParticipants,
        createdBy: creatorId,
        createdAt: now,
        updatedAt: now,
      };
      setConversations((prev) => [newConv, ...prev]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("conversations")
            .insert({
              id,
              organization_id: organizationId,
              type: "group",
              name: cleanName,
              created_by_membership_id: creatorId,
            })
            .then(() =>
              supabase.from("conversation_participants").insert(
                uniqueParticipants.map((pid) => ({
                  organization_id: organizationId,
                  conversation_id: id,
                  membership_id: pid,
                }))
              )
            )
            .then(() => {
              void loadFromSupabase();
            });
        }
      }

      return { ok: true, conversationId: id };
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const sendMessage = useCallback<MessagesContextValue["sendMessage"]>(
    (input) => {
      const cleanBody = input.body.trim();
      if (!cleanBody && !input.attachment) {
        return { ok: false, error: "Message cannot be empty." };
      }

      const msgId =
        !isDemo && typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `msg-${Date.now()}`;
      const finalBody =
        cleanBody ||
        (input.attachment ? `Sent attachment: ${input.attachment.name}` : "");

      const msg: ChatMessage = {
        id: msgId,
        conversationId: input.conversationId,
        senderId: input.senderId,
        senderName: input.senderName,
        senderInitials: input.senderInitials,
        body: finalBody,
        createdAt: formatNowShort(),
        attachment: input.attachment,
        readBy: [input.senderId],
      };

      setMessages((prev) => [...prev, msg]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === input.conversationId
            ? { ...c, updatedAt: formatNowFull() }
            : c
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("messages")
            .insert({
              id: msgId,
              organization_id: organizationId,
              conversation_id: input.conversationId,
              sender_membership_id: input.senderId,
              body: finalBody,
              attachment: input.attachment ?? null,
            })
            .then(() =>
              supabase
                .from("conversations")
                .update({ updated_at: new Date().toISOString() })
                .eq("id", input.conversationId)
            );
        }
      }

      return { ok: true };
    },
    [isDemo, organizationId]
  );

  const markConversationRead = useCallback(
    (conversationId: string, userId: string) => {
      const unreadIds = messages
        .filter(
          (m) =>
            m.conversationId === conversationId && !m.readBy.includes(userId)
        )
        .map((m) => m.id);

      setMessages((prev) =>
        prev.map((m) =>
          m.conversationId === conversationId && !m.readBy.includes(userId)
            ? { ...m, readBy: [...m.readBy, userId] }
            : m
        )
      );

      if (!isDemo && organizationId && unreadIds.length > 0) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase.from("message_reads").upsert(
          unreadIds.map((messageId) => ({
            message_id: messageId,
            membership_id: userId,
            organization_id: organizationId,
          })),
          { onConflict: "message_id,membership_id" }
        );
      }
    },
    [messages, isDemo, organizationId]
  );

  const markConversationUnread = useCallback(
    (conversationId: string, userId: string) => {
      const convMsgs = messages.filter(
        (m) => m.conversationId === conversationId
      );
      const lastMsg = convMsgs[convMsgs.length - 1];

      setMessages((prev) => {
        const lastIndex = [...prev]
          .reverse()
          .findIndex((m) => m.conversationId === conversationId);
        if (lastIndex === -1) return prev;
        const targetIdx = prev.length - 1 - lastIndex;
        return prev.map((m, i) =>
          i === targetIdx
            ? { ...m, readBy: m.readBy.filter((id) => id !== userId) }
            : m
        );
      });

      if (!isDemo && organizationId && lastMsg) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("message_reads")
          .delete()
          .eq("message_id", lastMsg.id)
          .eq("membership_id", userId)
          .eq("organization_id", organizationId);
      }
    },
    [messages, isDemo, organizationId]
  );

  const renameGroupConversation = useCallback(
    (conversationId: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId && c.type === "group"
            ? { ...c, name: clean, updatedAt: formatNowFull() }
            : c
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("conversations")
          .update({ name: clean, updated_at: new Date().toISOString() })
          .eq("id", conversationId)
          .eq("organization_id", organizationId);
      }
    },
    [isDemo, organizationId]
  );

  const addParticipantToGroup = useCallback(
    (conversationId: string, employeeId: string) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId &&
          c.type === "group" &&
          !c.participantIds.includes(employeeId)
            ? {
                ...c,
                participantIds: [...c.participantIds, employeeId],
                updatedAt: formatNowFull(),
              }
            : c
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("conversation_participants")
          .upsert(
            {
              organization_id: organizationId,
              conversation_id: conversationId,
              membership_id: employeeId,
            },
            { onConflict: "conversation_id,membership_id" }
          );
      }
    },
    [isDemo, organizationId]
  );

  const removeParticipantFromGroup = useCallback(
    (conversationId: string, employeeId: string) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId && c.type === "group"
            ? {
                ...c,
                participantIds: c.participantIds.filter(
                  (id) => id !== employeeId
                ),
                updatedAt: formatNowFull(),
              }
            : c
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("conversation_participants")
          .delete()
          .eq("conversation_id", conversationId)
          .eq("membership_id", employeeId)
          .eq("organization_id", organizationId);
      }
    },
    [isDemo, organizationId]
  );

  const value = useMemo<MessagesContextValue>(
    () => ({
      conversations,
      messages,
      getPermittedConversations,
      getPermittedContacts,
      getMessagesForConversation,
      getUnreadCountForConversation,
      getTotalUnreadCount,
      createDirectConversation,
      createGroupConversation,
      sendMessage,
      markConversationRead,
      markConversationUnread,
      renameGroupConversation,
      addParticipantToGroup,
      removeParticipantFromGroup,
    }),
    [
      conversations,
      messages,
      getPermittedConversations,
      getPermittedContacts,
      getMessagesForConversation,
      getUnreadCountForConversation,
      getTotalUnreadCount,
      createDirectConversation,
      createGroupConversation,
      sendMessage,
      markConversationRead,
      markConversationUnread,
      renameGroupConversation,
      addParticipantToGroup,
      removeParticipantFromGroup,
    ]
  );

  return (
    <MessagesContext.Provider value={value}>
      {children}
    </MessagesContext.Provider>
  );
}

export function useMessages(): MessagesContextValue {
  const ctx = useContext(MessagesContext);
  if (!ctx) {
    throw new Error("useMessages must be used within a MessagesProvider");
  }
  return ctx;
}
