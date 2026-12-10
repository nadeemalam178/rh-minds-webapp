import { NextResponse } from "next/server";
import { getServerAuthContext } from "@/lib/supabase/auth";

export async function GET() {
  const ctx = await getServerAuthContext();
  if (!ctx.authenticated) {
    return NextResponse.json(
      { authenticated: false, error: "Not authenticated." },
      { status: 401 }
    );
  }
  return NextResponse.json(ctx);
}
