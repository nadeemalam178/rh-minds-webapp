import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Controlled one-time Super Admin bootstrap endpoint.
 * Requires BOTH:
 * 1. Valid server-only SUPER_ADMIN_BOOTSTRAP_SECRET header (`x-bootstrap-secret`)
 * 2. Authenticated Supabase Auth user session (prevents anonymous provisioning)
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Super Admin HTTP bootstrap is disabled in production." },
      { status: 403 }
    );
  }

  const expectedSecret = process.env.SUPER_ADMIN_BOOTSTRAP_SECRET?.trim() ?? "";
  if (
    !expectedSecret ||
    expectedSecret.includes("replace-with-strong-random-bootstrap-secret")
  ) {
    return NextResponse.json(
      { error: "Super Admin bootstrap is not configured on this server." },
      { status: 503 }
    );
  }

  const providedSecret = request.headers.get("x-bootstrap-secret")?.trim() ?? "";
  if (!providedSecret || !safeCompare(providedSecret, expectedSecret)) {
    return NextResponse.json(
      { error: "Invalid bootstrap authorization." },
      { status: 403 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "An authenticated, verified Supabase user session is required." },
      { status: 401 }
    );
  }

  let reason = "Initial platform Super Admin bootstrap";
  try {
    const body = (await request.json()) as { reason?: string };
    if (body?.reason?.trim()) {
      reason = body.reason.trim().slice(0, 200);
    }
  } catch {
    // Optional JSON body
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("bootstrap_super_admin", {
      p_target_user_id: user.id,
      p_reason: reason,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true, result: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Bootstrap failed due to server error.",
      },
      { status: 500 }
    );
  }
}
