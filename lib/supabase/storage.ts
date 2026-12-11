import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export function validateAttachmentFile(file: File): {
  ok: boolean;
  error?: string;
} {
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: "File exceeds 10MB maximum size limit." };
  }
  if (file.type && !ALLOWED_TYPES.has(file.type)) {
    return {
      ok: false,
      error: "Unsupported file type. Allowed: PNG, JPG, WEBP, PDF, TXT, CSV, DOCX, XLSX.",
    };
  }
  return { ok: true };
}

/**
 * Uploads an attachment into the private `attachments` bucket scoped by
 * organization_id and resource scope (membership_id for leave, conversation_id for messages).
 * Never creates public URLs.
 */
export async function uploadPrivateAttachment(
  organizationId: string,
  folder: "messages" | "leave",
  file: File,
  ownerScopeId?: string
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const check = validateAttachmentFile(file);
  if (!check.ok) return check;

  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, error: "Supabase client unavailable." };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const cleanScope = ownerScopeId?.replace(/[^a-zA-Z0-9-]/g, "");
  const objectPath = cleanScope
    ? `${organizationId}/${folder}/${cleanScope}/${Date.now()}-${safeName}`
    : `${organizationId}/${folder}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from("attachments")
    .upload(objectPath, file, {
      upsert: false,
      contentType: file.type || "application/octet-stream",
    });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, path: objectPath };
}

export async function getPrivateAttachmentSignedUrl(
  objectPath: string
): Promise<string | null> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from("attachments")
    .createSignedUrl(objectPath, 300); // 5 minutes
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
