"use client";

import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/types";

export function Card({
  className,
  children,
  interactive = false,
  variant = "charcoal",
}: {
  className?: string;
  children: React.ReactNode;
  interactive?: boolean;
  variant?: "charcoal" | "obsidian" | "oxblood";
}) {
  const variantClasses = {
    charcoal:
      "border-[var(--border)] bg-[var(--surface)] shadow-[0_2px_10px_rgba(20,25,24,0.03)]",
    obsidian:
      "border-[var(--border-subtle)] bg-[var(--surface-inset)]",
    oxblood:
      "border-[#C81E24]/30 bg-[var(--surface)] shadow-[0_6px_20px_rgba(200,30,36,0.06)]",
  }[variant];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={cn(
        "rounded-2xl border",
        variantClasses,
        interactive &&
          "transition-all duration-150 hover:border-[#C81E24]/45 hover:shadow-[0_6px_18px_rgba(20,25,24,0.06)]",
        className
      )}
    >
      {children}
    </motion.div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4",
        className
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold leading-snug text-[var(--foreground)]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-[12px] leading-normal text-[var(--bronze)]">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[16px] sm:text-[17px] font-bold tracking-tight text-[var(--foreground)]">
        {title}
      </h2>
      {action}
    </div>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "destructive" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}) {
  const variants = {
    primary:
      "bg-[#C81E24] text-white border border-transparent hover:bg-[#A6171C] active:bg-[#8E1118]",
    secondary:
      "bg-[var(--surface)] text-[var(--foreground)] border border-[var(--border)] hover:border-[#C81E24]/50 hover:bg-[var(--surface-inset)]",
    destructive:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border border-[var(--status-danger-border)] hover:bg-[#C81E24] hover:text-white",
    ghost:
      "bg-transparent text-[var(--bronze)] border border-transparent hover:bg-[var(--surface-inset)] hover:text-[var(--foreground)]",
  }[variant];

  const sizes = {
    sm: "h-8 px-3 text-[11px] rounded-full gap-1.5",
    md: "h-9 px-4 text-xs rounded-full gap-2",
    lg: "h-11 px-5 text-sm rounded-full gap-2",
  }[size];

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
        variants,
        sizes,
        className
      )}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}

export function SemanticBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: "firstParty" | "customer" | "success" | "warning" | "danger" | "neutral";
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    firstParty: "bg-[#C81E24] text-white border border-transparent",
    customer:
      "bg-[var(--surface-inset)] text-[var(--bronze)] border border-[var(--border)]",
    success:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border border-[var(--status-success-border)]",
    warning:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border border-[var(--status-warning-border)]",
    danger:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border border-[var(--status-danger-border)]",
    neutral:
      "bg-[var(--surface-inset)] text-[var(--bronze)] border border-[var(--border)]",
  }[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        styles,
        className
      )}
    >
      {children}
    </span>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = "Search...",
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bronze)]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-inset)] pl-10 pr-3 text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--bronze)]/70 focus:border-[#C81E24] focus:outline-none"
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-inset)] p-8 sm:p-10 text-center space-y-2.5">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--bronze)] border border-[var(--border)]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[var(--foreground)]">{title}</h3>
      <p className="mx-auto max-w-md text-xs text-[var(--bronze)]">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--status-danger-fg)] mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-[var(--status-danger-fg)]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--foreground)]/85">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--foreground)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--bronze)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-xl p-1.5 text-[var(--bronze)] hover:bg-[var(--surface-inset)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  itemLabel = "items",
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--bronze)]">
      <span>
        Page <strong className="text-[var(--foreground)]">{page}</strong> of{" "}
        <strong className="text-[var(--foreground)]">{totalPages}</strong> (
        {totalItems} {itemLabel})
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function KpiCard({
  label,
  value,
  note,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  note: string;
  icon: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
}) {
  const toneClasses = {
    neutral: "bg-[#C81E24]/10 text-[#C81E24] border border-[#C81E24]/20",
    success:
      "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border border-[var(--status-success-border)]",
    warning:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border border-[var(--status-warning-border)]",
    danger:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border border-[var(--status-danger-border)]",
    info: "bg-[var(--surface-inset)] text-[var(--bronze)] border border-[var(--border)]",
  }[tone];

  return (
    <Card interactive className="p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] sm:text-[13px] font-medium text-[var(--bronze)] truncate">
          {label}
        </span>
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            toneClasses
          )}
        >
          {icon}
        </div>
      </div>
      <p className="mt-3 text-[28px] leading-none font-bold tracking-tight text-[var(--foreground)] tabular-nums">
        {value}
      </p>
      <p className="mt-2 text-[12px] text-[var(--bronze)] truncate">{note}</p>
    </Card>
  );
}

export function Avatar({
  initials,
  size = "md",
  className,
}: {
  initials: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClasses = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-[12px]",
    lg: "h-12 w-12 text-[14px]",
  }[size];

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[#C81E24] font-semibold text-white ring-2 ring-[#C81E24]/20",
        sizeClasses,
        className
      )}
    >
      {initials}
    </div>
  );
}

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const config: Record<
    AttendanceStatus,
    { label: string; classes: string; dot: string }
  > = {
    present: {
      label: "Present",
      classes:
        "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] ring-[var(--status-success-border)]",
      dot: "bg-[var(--status-success-fg)]",
    },
    late: {
      label: "Late",
      classes:
        "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] ring-[var(--status-warning-border)]",
      dot: "bg-[var(--status-warning-fg)]",
    },
    absent: {
      label: "Absent",
      classes:
        "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] ring-[var(--status-danger-border)]",
      dot: "bg-[var(--status-danger-fg)]",
    },
    on_leave: {
      label: "On Leave",
      classes:
        "bg-[var(--surface-inset)] text-[var(--foreground)] ring-[var(--border)]",
      dot: "bg-[var(--bronze)]",
    },
    incomplete: {
      label: "Incomplete",
      classes:
        "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] ring-[var(--status-warning-border)]",
      dot: "bg-[var(--status-warning-fg)]",
    },
    weekly_off: {
      label: "Weekly Off",
      classes:
        "bg-[var(--surface-inset)] text-[var(--bronze)] ring-[var(--border)]",
      dot: "bg-[var(--bronze)]",
    },
    holiday: {
      label: "Holiday",
      classes: "bg-[#C81E24]/10 text-[#C81E24] ring-[#C81E24]/25",
      dot: "bg-[#C81E24]",
    },
    checked_out: {
      label: "Checked Out",
      classes:
        "bg-[var(--surface-inset)] text-[var(--bronze)] ring-[var(--border)]",
      dot: "bg-[var(--bronze)]",
    },
  };

  const { label, classes, dot } = config[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-medium ring-1 ring-inset whitespace-nowrap",
        classes
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />
      {label}
    </span>
  );
}

export function RoleBadge({ roleLabel }: { roleLabel: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-[#C81E24]/12 border border-[#C81E24]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#C81E24]">
      {roleLabel}
    </span>
  );
}
