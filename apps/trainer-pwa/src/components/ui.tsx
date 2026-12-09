import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowRight, ChevronLeft, RefreshCw } from "lucide-react";

export function PageHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-0.5">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-slate-600 mt-1">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function BackLink({ to, label = "Back" }: { to: string; label?: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-semibold text-slate-700 hover:text-slate-950 rounded-lg"
    >
      <ChevronLeft size={18} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}

export function ErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900 flex flex-col gap-3"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
        <p className="text-sm font-medium leading-snug">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-red-200 text-sm font-semibold text-red-900 hover:bg-red-100"
        >
          <RefreshCw size={15} aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

export function NoticeBox({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="status"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 flex items-start justify-between gap-3 mb-4"
    >
      <p className="text-sm font-medium leading-snug">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

export function EmptyCard({
  title,
  body,
  actionLabel,
  actionTo,
}: {
  title: string;
  body?: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-xs">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {body && <p className="text-sm text-slate-600 mt-1">{body}</p>}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-3 inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl text-sm font-semibold btn-secondary"
        >
          <span>{actionLabel}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function LoadingStack() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
      <div className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
      <div className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SessionStatusBadge({ status }: { status: "DRAFT" | "PUBLISHED" | "CANCELED" }) {
  if (status === "PUBLISHED") {
    return (
      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-900">
        Ready to run
      </span>
    );
  }
  if (status === "CANCELED") {
    return (
      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-red-100 text-red-900">
        Canceled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-900">
      Draft
    </span>
  );
}

export function MembershipBadge({
  accessStatus,
  membershipStatus,
}: {
  accessStatus: string;
  membershipStatus: string;
}) {
  if (accessStatus !== "ACTIVE") {
    return (
      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-slate-200 text-slate-800">
        Access paused
      </span>
    );
  }
  switch (membershipStatus) {
    case "ACTIVE":
      return (
        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-900">
          Active
        </span>
      );
    case "EXPIRING_SOON":
      return (
        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-900">
          Expiring soon
        </span>
      );
    case "EXPIRED":
      return (
        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-red-100 text-red-900">
          Expired
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-slate-100 text-slate-700">
          No membership
        </span>
      );
  }
}
