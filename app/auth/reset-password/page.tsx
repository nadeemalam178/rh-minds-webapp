"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Password reset is temporarily unavailable. Please contact your administrator.");
      return;
    }
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/auth/callback?next=/`,
      }
    );
    if (resetErr) {
      setError(resetErr.message);
      return;
    }
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#641E26]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="text-[16px] font-bold">Password Recovery</h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-[12px] text-[var(--bronze)] hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </div>

        {sent ? (
          <div className="py-4 text-center space-y-2">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
            <p className="text-[14px] font-semibold">Recovery Email Sent</p>
            <p className="text-[12px] text-[var(--bronze)]">
              Check your inbox for the password reset link.
            </p>
          </div>
        ) : (
          <form onSubmit={handleRequestReset} className="space-y-3">
            {error && (
              <p className="rounded-lg bg-[#641E26]/40 border border-[#9B4546]/60 px-3 py-2 text-xs text-[#F5C2C2]">
                {error}
              </p>
            )}
            <div>
              <label className="block text-[12px] text-[var(--bronze)] mb-1">
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bronze)]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@rhminds.org"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] py-2.5 pl-9 pr-3 text-[13px] text-[var(--foreground)]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-lg bg-[#641E26] py-2.5 text-[13px] font-semibold text-white hover:bg-[#81343A]"
            >
              Send Recovery Link
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
