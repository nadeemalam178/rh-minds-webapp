import { NextResponse } from "next/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const configured = isSupabaseConfigured();
  const demoMode = isDemoMode();

  if (!configured) {
    return NextResponse.json({
      status: "not_connected",
      configured: false,
      demoMode,
      message:
        "Supabase environment variables are not configured yet. Running in local demo mode.",
    });
  }

  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ status: "not_connected", configured: false, demoMode });
    }
    const { error } = await supabase.from("organization_roles").select("code").limit(1);
    return NextResponse.json({
      status: error ? "schema_pending" : "connected",
      configured: true,
      demoMode,
      schemaReady: !error,
    });
  } catch {
    return NextResponse.json(
      { status: "error", configured: true, demoMode },
      { status: 500 }
    );
  }
}
