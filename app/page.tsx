"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";

export default function LandingAndLoginPage() {
  const router = useRouter();
  const { user, isHydrated, loginWithSupabase } = useAuth();
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [mobileView, setMobileView] = useState<"welcome" | "signin">("welcome");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isHydrated || !user) return;
    router.replace("/dashboard");
  }, [isHydrated, user, router]);

  const handleGetStarted = () => {
    setMobileView("signin");
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 80);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Please enter your work email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginWithSupabase(identifier, password);
      if (!result.ok) {
        setError(result.error ?? "Invalid email or password.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="RH MINDS"
            className="h-10 w-10 rounded-2xl shadow-sm ring-1 ring-black/10"
          />
          <div className="leading-tight">
            <span className="text-[16px] font-extrabold tracking-tight text-[var(--foreground)]">
              RH <span className="text-[#C81E24]">MINDS</span>
            </span>
            <p className="text-[11px] font-medium text-[var(--bronze)]">
              Smart Attendance
            </p>
          </div>
        </div>

        <ThemeSwitcher />
      </header>

      {/* Main Content — Finora-inspired Landing + Sign-In */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left / Mobile Welcome Hero */}
          <section
            className={`lg:col-span-7 space-y-6 ${
              mobileView === "signin" ? "hidden lg:block" : "block"
            }`}
          >
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C81E24]/10 border border-[#C81E24]/20 px-3 py-1 text-[11px] font-semibold text-[#C81E24]">
                <ShieldCheck className="h-3.5 w-3.5" />
                RH MINDS Workspace
              </span>
              <h1 className="text-[32px] sm:text-[44px] font-extrabold tracking-tight leading-[1.12] text-[var(--foreground)]">
                Take Control of Your Attendance
              </h1>
              <p className="text-[15px] sm:text-[16px] leading-relaxed text-[var(--bronze)] max-w-xl">
                Check in smoothly, monitor your 9-hour daily shift in real time,
                and submit leave requests from any device.
              </p>
            </div>

            {/* Framed RH MINDS Banner Showcase Card */}
            <div className="rounded-3xl overflow-hidden border border-[var(--border)] bg-[#0A0A0C] shadow-[0_14px_34px_rgba(10,10,12,0.14)]">
              <div className="p-2 sm:p-3 bg-gradient-to-br from-[#0A0A0C] via-[#17090B] to-[#0A0A0C]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/rh-minds-banner.jpg"
                  alt="RH MINDS — Strategy, Communication, Impact"
                  className="w-full h-auto rounded-2xl object-cover"
                />
              </div>
              <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-[#111216] px-4 py-3.5 text-center">
                <div>
                  <p className="text-xs font-bold text-white flex items-center justify-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#EF1D25]" />
                    09:00 AM
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    09:30 IST Grace
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-white">540 Mins</p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    9h Shift Target
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-white flex items-center justify-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#EF1D25]" />
                    Event GPS
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Check-in/out only
                  </p>
                </div>
              </div>
            </div>

            {/* Mobile Finora Pill CTAs */}
            <div className="space-y-3 pt-1 lg:hidden">
              <button
                type="button"
                onClick={handleGetStarted}
                className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-full bg-[#C81E24] px-6 py-3 text-[15px] font-semibold text-white shadow-lg shadow-[#C81E24]/25 transition-colors hover:bg-[#A6171C]"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-center text-[13px] text-[var(--bronze)]">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={handleGetStarted}
                  className="font-semibold text-[#C81E24] hover:underline"
                >
                  Sign In
                </button>
              </p>
            </div>
          </section>

          {/* Right / Sign-In Card */}
          <section
            className={`lg:col-span-5 ${
              mobileView === "welcome" ? "hidden lg:block" : "block"
            }`}
          >
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[0_12px_36px_rgba(20,25,24,0.06)]">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-[22px] font-bold tracking-tight text-[var(--foreground)]">
                    Sign in to RH MINDS
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--bronze)]">
                    Enter your company credentials to continue
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileView("welcome")}
                  className="lg:hidden text-xs font-semibold text-[#C81E24]"
                >
                  Back
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--status-danger-fg)]">
                  {error}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="work-email"
                    className="block text-xs font-semibold text-[var(--foreground)] mb-1.5"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bronze)]" />
                    <input
                      ref={emailInputRef}
                      id="work-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="name@rhminds.org"
                      className="h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-inset)] pl-10 pr-4 text-sm text-[var(--foreground)] placeholder:text-[var(--bronze)]/60 focus:border-[#C81E24] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs font-semibold text-[var(--foreground)]"
                    >
                      Password
                    </label>
                    <Link
                      href="/auth/reset-password"
                      className="text-xs font-medium text-[#C81E24] hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bronze)]" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-inset)] pl-10 pr-11 text-sm text-[var(--foreground)] placeholder:text-[var(--bronze)]/60 focus:border-[#C81E24] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--bronze)] hover:text-[var(--foreground)]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 h-12 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#C81E24] px-6 text-sm font-semibold text-white shadow-md shadow-[#C81E24]/20 transition-colors hover:bg-[#A6171C] disabled:opacity-50"
                >
                  {submitting ? "Signing in..." : "Sign In"}
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <p className="mt-5 text-center text-[11px] text-[var(--bronze)]">
                Secured by Supabase Auth · Installable on Android &amp; Desktop
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
