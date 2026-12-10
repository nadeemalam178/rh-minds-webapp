"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  Palette,
  Phone,
  Shield,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar, Card, RoleBadge } from "@/components/ui/primitives";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (newPassword.length < 8) {
      setPwdError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPwdError(data.error ?? "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdSuccess("Password updated successfully.");
    } catch {
      setPwdError("Network error while updating password.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    router.push("/");
  };

  return (
    <AppShell title="Profile" breadcrumb="Profile">
      {user && (
        <div className="max-w-3xl space-y-5">
          {/* Finora-inspired Profile Identity & Banner Status Card */}
          <div className="rh-hero-gradient rounded-3xl p-6 text-white shadow-[0_14px_34px_rgba(200,30,36,0.18)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar
                  initials={user.avatarInitials}
                  size="lg"
                  className="h-16 w-16 text-lg bg-white text-[#C81E24] ring-4 ring-white/20"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[20px] font-extrabold text-white">
                      {user.name}
                    </h2>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      {user.roleLabel}
                    </span>
                  </div>
                  <p className="text-[13px] text-white/80">{user.email}</p>
                  <p className="text-[12px] text-white/70">
                    Code: {user.employeeCode}
                    {user.joinedDate ? ` · Joined ${user.joinedDate}` : ""}
                  </p>
                </div>
              </div>
              <RoleBadge roleLabel="Active" />
            </div>
          </div>

          {/* Finora-style Grouped Info Rows */}
          <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {[
              { label: "Work Email", value: user.email, icon: Mail },
              {
                label: "Mobile Number",
                value: user.mobile || "Not set",
                icon: Phone,
              },
              { label: "Access Role", value: user.roleLabel, icon: Shield },
            ].map((field) => {
              const Icon = field.icon;
              return (
                <div
                  key={field.label}
                  className="flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-inset)] text-[#C81E24]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-medium text-[var(--foreground)]">
                      {field.label}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-[var(--bronze)] truncate">
                    {field.value}
                  </span>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-inset)] text-[#C81E24]">
                  <Palette className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium text-[var(--foreground)]">
                  Appearance
                </span>
              </div>
              <ThemeSwitcher />
            </div>
          </Card>

          {/* Change Password Card */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDECEE] text-[#C81E24]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[var(--foreground)]">
                    Change Password
                  </h3>
                  <p className="text-xs text-[var(--bronze)]">
                    Verified securely through Supabase Auth
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Show
                  </>
                )}
              </button>
            </div>

            {pwdError && (
              <div className="mb-3 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-danger-fg)]">
                {pwdError}
              </div>
            )}

            {pwdSuccess && (
              <div className="mb-3 flex items-center gap-2 rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-success-fg)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {pwdSuccess}
              </div>
            )}

            <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--bronze)] mb-1">
                  Current Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-inset)] px-4 text-sm text-[var(--foreground)] focus:border-[#C81E24] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--bronze)] mb-1">
                    New Password (min 8 chars)
                  </label>
                  <input
                    type={showPasswords ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-inset)] px-4 text-sm text-[var(--foreground)] focus:border-[#C81E24] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--bronze)] mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type={showPasswords ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-inset)] px-4 text-sm text-[var(--foreground)] focus:border-[#C81E24] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 inline-flex items-center justify-center rounded-full bg-[#C81E24] px-6 text-sm font-semibold text-white hover:bg-[#A6171C] disabled:opacity-50"
                >
                  {saving ? "Updating..." : "Update Password"}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="h-11 inline-flex items-center justify-center gap-2 rounded-full border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-5 text-sm font-semibold text-[var(--status-danger-fg)] hover:opacity-90"
                >
                  <LogOut className="h-4 w-4" />
                  Log Out
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
