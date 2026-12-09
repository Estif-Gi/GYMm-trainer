import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ApiClientError } from "@gym/shared";
import { CheckCircle2, Clock } from "lucide-react";
import { allRows, api, errorText } from "../api";
import { useTrainerStore } from "../store";
import type {
  AttendanceRecord,
  GymBootstrap,
  MemberDetail,
  MemberDirectoryItem,
} from "../types";
import { formatDateTime } from "../utils/date";
import {
  BackLink,
  EmptyCard,
  ErrorBox,
  LoadingStack,
  MembershipBadge,
  PageHeading,
} from "../components/ui";

function isRevocationError(err: unknown): boolean {
  return (
    err instanceof ApiClientError &&
    (err.status === 403 || err.status === 404) &&
    ["MEMBER_ACCESS_DENIED", "MEMBER_NOT_FOUND", "GYM_ACCESS_DENIED"].includes(err.code)
  );
}

export function MemberDetailPage({ bootstrap }: { bootstrap: GymBootstrap }) {
  const { memberId } = useParams();
  const { gym } = bootstrap;
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as { member?: MemberDirectoryItem } | null;

  const requestEpoch = useTrainerStore((s) => s.requestEpoch);
  const setPermissionNotice = useTrainerStore((s) => s.setPermissionNotice);

  const [member, setMember] = useState<MemberDetail | null>(navState?.member ?? null);
  const [displayName, setDisplayName] = useState<string>(
    navState?.member?.profile?.displayName ||
      navState?.member?.memberNumber ||
      "Member",
  );
  const [memberLoading, setMemberLoading] = useState(true);
  const [memberError, setMemberError] = useState<string | null>(null);

  const [attendance, setAttendance] = useState<AttendanceRecord[] | null>(null);
  const [attendanceLoading, setAttendanceLoading] = useState(true);
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!memberId) return;
    const controller = new AbortController();
    const epochAtStart = requestEpoch;

    setMemberLoading(true);
    setMemberError(null);
    setAttendanceLoading(true);
    setAttendanceError(null);
    setAttendance(null);

    api
      .get<MemberDetail>(`/gyms/${gym.id}/members/${memberId}`, {
        signal: controller.signal,
        cache: "no-store",
      })
      .then((detail) => {
        if (controller.signal.aborted) return;
        if (useTrainerStore.getState().requestEpoch !== epochAtStart) return;
        setMember(detail);
        if (!navState?.member?.profile?.displayName && detail.memberNumber) {
          setDisplayName(`Member #${detail.memberNumber}`);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (isRevocationError(err)) {
          setMember(null);
          setAttendance(null);
          setPermissionNotice(
            "Access to this member was removed or your assignment changed.",
          );
          navigate("/members", { replace: true });
          return;
        }
        setMemberError(errorText(err, gym.timezone));
      })
      .finally(() => {
        if (!controller.signal.aborted) setMemberLoading(false);
      });

    allRows<AttendanceRecord>(
      `/gyms/${gym.id}/attendance?subjectGymUserId=${encodeURIComponent(memberId)}`,
      controller.signal,
    )
      .then((rows) => {
        if (controller.signal.aborted) return;
        if (useTrainerStore.getState().requestEpoch !== epochAtStart) return;
        const sorted = [...rows].sort(
          (a, b) => +new Date(b.checkedInAt) - +new Date(a.checkedInAt),
        );
        setAttendance(sorted);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (isRevocationError(err)) {
          setMember(null);
          setAttendance(null);
          setPermissionNotice(
            "Access to this member was removed or your assignment changed.",
          );
          navigate("/members", { replace: true });
          return;
        }
        setAttendanceError(errorText(err, gym.timezone));
      })
      .finally(() => {
        if (!controller.signal.aborted) setAttendanceLoading(false);
      });

    return () => controller.abort();
  }, [memberId, gym.id, gym.timezone, requestEpoch, reloadKey, navigate, navState, setPermissionNotice]);

  const latest = attendance?.[0] ?? null;

  return (
    <div className="space-y-4">
      <BackLink to="/members" label="Members" />

      {memberLoading && !member ? (
        <LoadingStack />
      ) : memberError ? (
        <ErrorBox message={memberError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : member ? (
        <>
          <PageHeading
            eyebrow={member.memberNumber ? `Member #${member.memberNumber}` : "Assigned member"}
            title={displayName}
            action={
              <MembershipBadge
                accessStatus={member.status}
                membershipStatus={member.membership?.status}
              />
            }
          />

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Membership
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {member.membership?.active ? "Active" : member.membership?.status || "Inactive"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Valid until
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {member.membership?.endAt
                  ? formatDateTime(member.membership.endAt, gym.timezone)
                  : "—"}
              </p>
            </div>
          </div>

          <section aria-labelledby="member-attendance-heading" className="space-y-2.5">
            <h2
              id="member-attendance-heading"
              className="text-xs font-bold uppercase tracking-wider text-slate-500"
            >
              Attendance
            </h2>

            {attendanceLoading ? (
              <LoadingStack />
            ) : attendanceError ? (
              <ErrorBox
                message={`Could not load attendance: ${attendanceError}`}
                onRetry={() => setReloadKey((k) => k + 1)}
              />
            ) : attendance && attendance.length === 0 ? (
              <EmptyCard
                title="No check-in recorded"
                body="Check-ins appear here once the front desk scans this member's pass."
              />
            ) : attendance ? (
              <>
                {latest && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
                    <CheckCircle2 size={20} className="text-emerald-700 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-900">
                        Latest check-in
                      </p>
                      <p className="text-sm font-bold text-slate-900">
                        {formatDateTime(latest.checkedInAt, gym.timezone)}
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-3xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs overflow-hidden">
                  {attendance.map((rec) => (
                    <div key={rec._id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock size={16} className="text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {formatDateTime(rec.checkedInAt, gym.timezone)}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-slate-500 shrink-0">
                        {rec.method}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
