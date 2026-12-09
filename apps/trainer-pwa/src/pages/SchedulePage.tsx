import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { CalendarDays, Clock, Info, Layers } from "lucide-react";
import { allRows, errorText } from "../api";
import { useTrainerStore } from "../store";
import type { ExerciseSession, GymBootstrap, GymSection } from "../types";
import {
  formatDateTime,
  formatDayLabel,
  formatTimeRange,
  isTodayInZone,
  isUpcomingDayInZone,
} from "../utils/date";
import {
  BackLink,
  EmptyCard,
  ErrorBox,
  LoadingStack,
  PageHeading,
  SessionStatusBadge,
} from "../components/ui";

export function SchedulePage({ bootstrap }: { bootstrap: GymBootstrap }) {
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

  const sorted = [...sessions].sort(
    (a, b) => +new Date(a.startsAt) - +new Date(b.startsAt),
  );
  const todayList = sorted.filter((s) => isTodayInZone(s.startsAt, gym.timezone));
  const upcomingList = sorted.filter((s) => isUpcomingDayInZone(s.startsAt, gym.timezone));

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow={gym.timezone || "UTC"}
        title="Schedule"
        subtitle="Your assigned sessions (read-only)."
      />

      {loading ? (
        <LoadingStack />
      ) : error ? (
        <ErrorBox message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : todayList.length === 0 && upcomingList.length === 0 ? (
        <EmptyCard
          title="No assigned sessions scheduled"
          body="Sessions and trainer assignments are managed by the gym owner."
        />
      ) : (
        <>
          <section aria-labelledby="sched-today">
            <h2
              id="sched-today"
              className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
            >
              Today
            </h2>
            {todayList.length === 0 ? (
              <EmptyCard title="No sessions assigned for today." />
            ) : (
              <div className="space-y-2.5">
                {todayList.map((s) => (
                  <SessionRow
                    key={s._id}
                    session={s}
                    sectionName={s.sectionId ? sections[s.sectionId] : undefined}
                    timezone={gym.timezone}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="sched-upcoming">
            <h2
              id="sched-upcoming"
              className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
            >
              Upcoming
            </h2>
            {upcomingList.length === 0 ? (
              <EmptyCard title="No upcoming sessions assigned." />
            ) : (
              <div className="space-y-2.5">
                {upcomingList.map((s) => (
                  <SessionRow
                    key={s._id}
                    session={s}
                    sectionName={s.sectionId ? sections[s.sectionId] : undefined}
                    timezone={gym.timezone}
                    showDay
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function SessionRow({
  session,
  sectionName,
  timezone,
  showDay = false,
}: {
  session: ExerciseSession;
  sectionName?: string;
  timezone?: string;
  showDay?: boolean;
}) {
  return (
    <Link
      to={`/schedule/${session._id}`}
      state={{ session, sectionName }}
      className={`block rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:bg-slate-50 ${
        session.status === "CANCELED" ? "opacity-65" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {showDay && (
            <p className="text-xs font-semibold text-slate-500 mb-0.5">
              {formatDayLabel(session.startsAt, timezone)}
            </p>
          )}
          <p className="text-sm font-bold text-slate-900">
            {formatTimeRange(session.startsAt, session.endsAt, timezone)}
          </p>
          <p
            className={`text-base font-semibold text-slate-800 mt-0.5 ${
              session.status === "CANCELED" ? "line-through" : ""
            }`}
          >
            {session.title}
          </p>
          {sectionName && (
            <p className="text-xs text-slate-500 mt-0.5">{sectionName}</p>
          )}
        </div>
        <SessionStatusBadge status={session.status} />
      </div>
    </Link>
  );
}

export function SessionDetailPage({ bootstrap }: { bootstrap: GymBootstrap }) {
  const { sessionId } = useParams();
  const { gym, access } = bootstrap;
  const location = useLocation();
  const navState = location.state as { session?: ExerciseSession; sectionName?: string } | null;

  const [session, setSession] = useState<ExerciseSession | null>(navState?.session ?? null);
  const [sectionName, setSectionName] = useState<string | undefined>(navState?.sectionName);
  const [loading, setLoading] = useState(!navState?.session);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (navState?.session && navState.session._id === sessionId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([
      allRows<ExerciseSession>(`/gyms/${gym.id}/sessions`, controller.signal),
      allRows<GymSection>(`/gyms/${gym.id}/sections`, controller.signal).catch(() => []),
    ])
      .then(([allSessions, allSections]) => {
        if (controller.signal.aborted) return;
        const found = allSessions.find(
          (s) =>
            s._id === sessionId &&
            (!Array.isArray(s.trainerGymUserIds) || s.trainerGymUserIds.includes(access.id)),
        );
        setSession(found ?? null);
        if (found?.sectionId) {
          setSectionName(allSections.find((sec) => sec._id === found.sectionId)?.name);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorText(err, gym.timezone));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [sessionId, gym.id, gym.timezone, access.id, navState]);

  return (
    <div className="space-y-4">
      <BackLink to="/schedule" label="Schedule" />
      {loading ? (
        <LoadingStack />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !session ? (
        <EmptyCard
          title="Session not found"
          body="This session may have been removed or unassigned."
          actionLabel="Back to schedule"
          actionTo="/schedule"
        />
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900 leading-tight">
              {session.title}
            </h1>
            <SessionStatusBadge status={session.status} />
          </div>

          <dl className="space-y-3 text-sm border-t border-slate-100 pt-4">
            <div className="flex items-start gap-2.5">
              <CalendarDays size={18} className="text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Start
                </dt>
                <dd className="font-semibold text-slate-900">
                  {formatDateTime(session.startsAt, gym.timezone)}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock size={18} className="text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  End
                </dt>
                <dd className="font-semibold text-slate-900">
                  {formatDateTime(session.endsAt, gym.timezone)}
                </dd>
              </div>
            </div>

            {sectionName && (
              <div className="flex items-start gap-2.5">
                <Layers size={18} className="text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Section
                  </dt>
                  <dd className="font-semibold text-slate-900">{sectionName}</dd>
                </div>
              </div>
            )}
          </dl>

          {session.description && (
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Notes
              </p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{session.description}</p>
            </div>
          )}

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-start gap-2 text-xs text-slate-600">
            <Info size={16} className="shrink-0 mt-0.5 text-slate-500" aria-hidden="true" />
            <span>
              Times shown in {gym.timezone || "UTC"}. Sessions and trainer assignments are managed by the gym owner.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
