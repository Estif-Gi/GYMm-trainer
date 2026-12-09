import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Clock, QrCode } from "lucide-react";
import { allRows, errorText } from "../api";
import { useTrainerStore } from "../store";
import type { ExerciseSession, GymBootstrap, GymSection } from "../types";
import { formatTimeRange, isTodayInZone } from "../utils/date";
import {
  EmptyCard,
  ErrorBox,
  LoadingStack,
  PageHeading,
  SessionStatusBadge,
} from "../components/ui";

export function TodayPage({ bootstrap }: { bootstrap: GymBootstrap }) {
  const { gym, access } = bootstrap;
  const requestEpoch = useTrainerStore((s) => s.requestEpoch);
  const [sessions, setSessions] = useState<ExerciseSession[]>([]);
  const [sections, setSections] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const epochAtStart = requestEpoch;
    setLoading(true);
    setError(null);
    setSessions([]);

    Promise.all([
      allRows<ExerciseSession>(`/gyms/${gym.id}/sessions`, controller.signal),
      allRows<GymSection>(`/gyms/${gym.id}/sections`, controller.signal).catch(() => []),
    ])
      .then(([allSessions, allSections]) => {
        if (controller.signal.aborted) return;
        if (useTrainerStore.getState().requestEpoch !== epochAtStart) return;

        const sectionMap: Record<string, string> = {};
        for (const sec of allSections) {
          sectionMap[sec._id] = sec.name;
        }
        setSections(sectionMap);

        // Trust API filtering, and additionally filter to this trainer when trainerGymUserIds is present
        // (protects multi-role accounts that also hold OWNER or CASHIER).
        const mine = allSessions.filter(
          (s) => !Array.isArray(s.trainerGymUserIds) || s.trainerGymUserIds.includes(access.id),
        );
        setSessions(mine);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(errorText(err, gym.timezone));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [gym.id, gym.timezone, access.id, requestEpoch, reloadKey]);

  const nowMs = Date.now();
  const todaySessions = sessions
    .filter((s) => isTodayInZone(s.startsAt, gym.timezone))
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));

  // Next assigned session: earliest today (or upcoming) that hasn't ended yet and isn't canceled,
  // preferring PUBLISHED, otherwise earliest upcoming session.
  const nextSession =
    todaySessions.find(
      (s) => s.status !== "CANCELED" && +new Date(s.endsAt) > nowMs,
    ) ??
    sessions
      .filter((s) => s.status !== "CANCELED" && +new Date(s.endsAt) > nowMs)
      .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))[0] ??
    null;

  const restOfToday = todaySessions.filter((s) => s._id !== nextSession?._id);

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow={gym.timezone ? `Today · ${gym.timezone}` : "Today"}
        title="Your shift"
      />

      {/* Visible shortcut to Show my QR */}
      <Link
        to="/pass"
        className="flex items-center justify-between gap-3 rounded-2xl p-4 min-h-[64px] shadow-xs btn-primary"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <QrCode size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-bold text-base leading-tight">Show my QR</p>
            <p className="text-xs opacity-85 truncate">
              Open your check-in pass for the front desk
            </p>
          </div>
        </div>
        <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
      </Link>

      {loading ? (
        <LoadingStack />
      ) : error ? (
        <ErrorBox message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : !nextSession && todaySessions.length === 0 ? (
        <EmptyCard
          title="No assigned sessions today."
          actionLabel="View schedule"
          actionTo="/schedule"
        />
      ) : (
        <>
          {nextSession && (
            <section aria-labelledby="next-session-heading">
              <div className="flex items-center justify-between mb-2">
                <h2
                  id="next-session-heading"
                  className="text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  Next assigned session
                </h2>
                <Link
                  to="/schedule"
                  className="text-xs font-semibold text-slate-700 hover:underline min-h-[44px] inline-flex items-center"
                >
                  Full schedule
                </Link>
              </div>
              <Link
                to={`/schedule/${nextSession._id}`}
                state={{ session: nextSession, sectionName: nextSession.sectionId ? sections[nextSession.sectionId] : undefined }}
                className="block rounded-3xl border-2 p-5 bg-white shadow-xs transition-colors hover:bg-slate-50"
                style={{ borderColor: "var(--primary)" }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    <Clock size={16} aria-hidden="true" />
                    {formatTimeRange(nextSession.startsAt, nextSession.endsAt, gym.timezone)}
                  </span>
                  <SessionStatusBadge status={nextSession.status} />
                </div>
                <h3 className="text-xl font-bold text-slate-900 leading-snug">
                  {nextSession.title}
                </h3>
                {nextSession.sectionId && sections[nextSession.sectionId] && (
                  <p className="text-sm text-slate-600 mt-1">
                    {sections[nextSession.sectionId]}
                  </p>
                )}
                {!isTodayInZone(nextSession.startsAt, gym.timezone) && (
                  <p className="text-xs font-medium text-slate-500 mt-2">
                    Upcoming session (none left today)
                  </p>
                )}
              </Link>
            </section>
          )}

          {restOfToday.length > 0 && (
            <section aria-labelledby="rest-today-heading">
              <h2
                id="rest-today-heading"
                className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
              >
                Rest of today
              </h2>
              <div className="space-y-2.5">
                {restOfToday.map((s) => (
                  <Link
                    key={s._id}
                    to={`/schedule/${s._id}`}
                    state={{ session: s, sectionName: s.sectionId ? sections[s.sectionId] : undefined }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 min-h-[60px] shadow-xs hover:bg-slate-50 ${
                      s.status === "CANCELED" ? "opacity-65" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {formatTimeRange(s.startsAt, s.endsAt, gym.timezone)}
                      </p>
                      <p className={`text-base font-semibold text-slate-800 truncate ${s.status === "CANCELED" ? "line-through" : ""}`}>
                        {s.title}
                      </p>
                      {s.sectionId && sections[s.sectionId] && (
                        <p className="text-xs text-slate-500 truncate">
                          {sections[s.sectionId]}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <SessionStatusBadge status={s.status} />
                      <CalendarDays size={16} className="text-slate-400" aria-hidden="true" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
