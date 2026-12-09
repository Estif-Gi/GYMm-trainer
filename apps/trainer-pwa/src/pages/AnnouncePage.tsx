import { useState, type FormEvent } from "react";
import { CheckCircle2, Info, Send, WifiOff } from "lucide-react";
import { api, errorText } from "../api";
import { scopeKey, useTrainerStore } from "../store";
import type { AnnouncementResponse, GymBootstrap } from "../types";
import { BackLink, ErrorBox, PageHeading } from "../components/ui";

export function AnnouncePage({
  accountId,
  bootstrap,
}: {
  accountId: string;
  bootstrap: GymBootstrap;
}) {
  const { gym } = bootstrap;
  const key = scopeKey(accountId, gym.id);

  const draft = useTrainerStore((s) => s.drafts[key]) ?? { title: "", body: "" };
  const sentInfo = useTrainerStore((s) => s.sentConfirmation[key]);
  const setDraft = useTrainerStore((s) => s.setDraft);
  const clearDraft = useTrainerStore((s) => s.clearDraft);
  const setSentConfirmation = useTrainerStore((s) => s.setSentConfirmation);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!navigator.onLine) {
      setError("A live internet connection is required to send an announcement. Your draft is preserved.");
      return;
    }

    const title = draft.title.trim();
    const body = draft.body.trim();
    if (!title || !body) return;

    setBusy(true);
    setError(null);

    try {
      // Exact contract: trainers omit memberGymUserIds so the backend resolves assigned active members.
      const res = await api.post<AnnouncementResponse>(
        `/gyms/${gym.id}/notifications`,
        { title, body },
      );
      clearDraft(accountId, gym.id);
      setSentConfirmation(accountId, gym.id, res.recipientCount);
    } catch (err) {
      // Preserve the draft on any error (including 409 DUPLICATE_OR_DAILY_LIMIT).
      setError(errorText(err, gym.timezone));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <BackLink to="/members" label="Members" />

      <PageHeading
        eyebrow={gym.name}
        title="Message members"
        subtitle="Send an update to your assigned members."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700 space-y-1.5 shadow-xs">
        <div className="flex items-start gap-2">
          <Info size={16} className="text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong>Audience:</strong> Delivered automatically to your currently assigned members who have an active membership and active account.
          </p>
        </div>
        <p className="pl-6 text-slate-600">
          <strong>Daily limit:</strong> One trainer announcement per gym-local day ({gym.timezone || "UTC"}).
        </p>
      </div>

      {sentInfo && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 flex items-start gap-3"
        >
          <CheckCircle2 size={20} className="text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-bold">Announcement sent</p>
            <p className="text-emerald-900">
              Delivered to {sentInfo.recipientCount}{" "}
              {sentInfo.recipientCount === 1 ? "member" : "members"}.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="ann-title">
            Title
          </label>
          <input
            id="ann-title"
            type="text"
            value={draft.title}
            onChange={(e) =>
              setDraft(accountId, gym.id, { ...draft, title: e.target.value })
            }
            required
            maxLength={120}
            placeholder="Schedule update or workout reminder"
            className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-slate-900"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="ann-body">
            Message
          </label>
          <textarea
            id="ann-body"
            value={draft.body}
            onChange={(e) =>
              setDraft(accountId, gym.id, { ...draft, body: e.target.value })
            }
            required
            maxLength={4000}
            rows={5}
            placeholder="Write a brief message for your assigned members…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-slate-900"
          />
        </div>

        {!navigator.onLine && (
          <p className="text-xs text-amber-800 flex items-center gap-1.5">
            <WifiOff size={14} aria-hidden="true" />
            <span>You are offline. Reconnect before sending.</span>
          </p>
        )}

        {error && <ErrorBox message={error} />}

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] rounded-2xl font-semibold text-base inline-flex items-center justify-center gap-2 btn-primary disabled:opacity-60"
        >
          <Send size={17} aria-hidden="true" />
          <span>{busy ? "Sending…" : "Send announcement"}</span>
        </button>
      </form>
    </div>
  );
}
