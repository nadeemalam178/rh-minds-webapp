import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const { origin } = new URL(request.url);
  const body = (await request.json()) as { action?: "resend" | "revoke" };

  if (body.action !== "resend" && body.action !== "revoke") {
    return NextResponse.json(
      { error: "Valid action ('resend' or 'revoke') is required." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: current, error: fetchErr } = await admin
    .from("owner_admin_invitations")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !current) {
    return NextResponse.json(
      { error: "Invitation not found." },
      { status: 404 }
    );
  }

  if (current.status === "accepted") {
    return NextResponse.json(
      { error: "Invitation has already been accepted." },
      { status: 409 }
    );
  }

  if (body.action === "revoke") {
    const { data: updated, error: updErr } = await admin
      .from("owner_admin_invitations")
      .update({
        status: "revoked",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    await admin.rpc("write_audit_log", {
      p_actor_user_id: auth.ctx.userId,
      p_actor_role: "super_admin",
      p_organization_id: current.organization_id,
      p_action: "OWNER_ADMIN_INVITE_REVOKED",
      p_target_table: "owner_admin_invitations",
      p_target_record_id: id,
      p_before_data: { status: current.status, email: current.email },
      p_after_data: { status: "revoked", email: current.email },
      p_reason: "Revoked by Platform Super Admin",
    });

    return NextResponse.json({ invitation: updated });
  }

  // Resend flow
  const nextExpiry = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: updated, error: updErr } = await admin
    .from("owner_admin_invitations")
    .update({
      status: "pending",
      expires_at: nextExpiry,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 400 });
  }

  let emailDispatched = false;
  let emailNotice: string | null = null;
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", current.email)
    .maybeSingle();

  if (!existingProfile) {
    const { error: invErr } = await admin.auth.admin.inviteUserByEmail(
      current.email,
      {
        redirectTo: `${origin}/auth/callback?next=/api/platform/invitations/accept`,
        data: {
          full_name: current.full_name,
          invited_organization_id: current.organization_id,
        },
      }
    );
    if (invErr) {
      emailNotice = invErr.message;
    } else {
      emailDispatched = true;
    }
  }

  await admin.rpc("write_audit_log", {
    p_actor_user_id: auth.ctx.userId,
    p_actor_role: "super_admin",
    p_organization_id: current.organization_id,
    p_action: "OWNER_ADMIN_INVITE_RESENT",
    p_target_table: "owner_admin_invitations",
    p_target_record_id: id,
    p_before_data: { status: current.status, expires_at: current.expires_at },
    p_after_data: { status: "pending", expires_at: nextExpiry, emailDispatched },
    p_reason: "Resent by Platform Super Admin",
  });

  return NextResponse.json({
    invitation: updated,
    emailDispatched,
    emailNotice,
  });
}
