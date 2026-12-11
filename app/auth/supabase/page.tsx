"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, LogOut, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";

interface MeResponse {
  authenticated: boolean;
  userId?: string;
  email?: string;
  isSuperAdmin?: boolean;
  organizationId?: string | null;
  organizationRole?: string | null;
  accountStatus?: string | null;
}

export default function SupabaseLiveAuthPage() {
  const configured = isSupabaseConfigured();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);

  const refreshServerSession = async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        setMe((await res.json()) as MeResponse);
      } else {
        setMe({ authenticated: false });
      }
    } catch {
      setMe({ authenticated: false });
    }
  };

  useEffect(() => {
    if (configured) {
      queueMicrotask(() => {
        void refreshServerSession();
      });
    }
  }, [configured]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Supabase is not configured in .env.local yet.");
      return;
    }

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() || undefined },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setStatusMsg(
        "Signup submitted. Check your inbox for the email verification link (or sign in if email confirmation is disabled)."
      );
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setStatusMsg("Signed in with Supabase Auth.");
      await refreshServerSession();
    }
  };

  const handleLogout = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    await fetch("/api/auth/logout", { method: "POST" });
    setMe({ authenticated: false });
    setStatusMsg("Signed out.");
  };

  return (
    <div className="min-h-screen bg-[#111111] text-[#E9DED6] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#641E26] text-[#F8F5F2]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[16px] font-bold truncate">
                RH MINDS · Live Auth
              </h1>
              <p className="text-[11px] text-[#A88B78] truncate">
                Enterprise Authentication
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeSwitcher compact />
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] text-[#A88B78] hover:text-[#E9DED6]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Login
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-[#3D3232] bg-[#292323] p-6 space-y-4">
          {!configured ? (
            <div className="rounded-xl border border-[#81343A]/60 bg-[#641E26]/30 p-4 text-[13px] text-[#E9DED6]">
              <p className="font-semibold">Supabase Not Connected Yet</p>
              <p className="mt-1 text-[12px] text-[#A88B78]">
                Create <code className="text-[#E9DED6]">.env.local</code> from{" "}
                <code className="text-[#E9DED6]">.env.example</code> with your
                Supabase Project URL and Anon Key, then restart the dev server.
              </p>
            </div>
          ) : me?.authenticated ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-300 text-[13px] font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                Verified Server Session Active
              </div>
              <div className="rounded-xl border border-[#3D3232] bg-[#191515] p-4 space-y-1.5 text-[12px]">
                <p>
                  <span className="text-[#A88B78]">User ID:</span>{" "}
                  <span className="font-mono">{me.userId}</span>
                </p>
                <p>
                  <span className="text-[#A88B78]">Email:</span> {me.email}
                </p>
                <p>
                  <span className="text-[#A88B78]">Super Admin:</span>{" "}
                  <strong>{me.isSuperAdmin ? "Yes (platform_roles)" : "No"}</strong>
                </p>
                <p>
                  <span className="text-[#A88B78]">Org Role:</span>{" "}
                  {me.organizationRole ?? "None (independent)"}
                </p>
              </div>
              {me.isSuperAdmin && (
                <Link
                  href="/platform"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#641E26] px-4 py-2.5 text-[13px] font-semibold text-[#E9DED6] hover:bg-[#81343A]"
                >
                  Open Platform Control Center
                </Link>
              )}
              {me.organizationId && (
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#3D3232] bg-[#191515] text-[13px] font-medium text-[#E9DED6] hover:border-[#81343A]"
                >
                  Open Organization Workspace
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#3D3232] bg-[#191515] text-[13px] font-medium text-[#E9DED6] hover:border-[#81343A]"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {(["signin", "signup"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-lg border py-2 text-[13px] font-medium ${
                      mode === m
                        ? "border-[#9B4546] bg-[#641E26]/40 text-[#E9DED6]"
                        : "border-[#3D3232] bg-[#191515] text-[#A88B78]"
                    }`}
                  >
                    {m === "signin" ? "Sign In" : "Sign Up"}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <p className="rounded-lg bg-[#641E26]/40 border border-[#9B4546]/60 px-3 py-2 text-xs text-[#F5C2C2]">
                  {errorMsg}
                </p>
              )}
              {statusMsg && (
                <p className="rounded-lg bg-emerald-950/70 border border-emerald-800/50 px-3 py-2 text-xs text-emerald-300">
                  {statusMsg}
                </p>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === "signup" && (
                  <div>
                    <label className="block text-[12px] text-[#A88B78] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 py-2 text-[13px] text-[#E9DED6]"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[12px] text-[#A88B78] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 py-2 text-[13px] text-[#E9DED6]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#A88B78] mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 py-2 text-[13px] text-[#E9DED6]"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#641E26] py-2.5 text-[13px] font-semibold text-[#E9DED6] hover:bg-[#81343A]"
                >
                  {mode === "signin" ? "Sign In with Supabase" : "Create Account"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
