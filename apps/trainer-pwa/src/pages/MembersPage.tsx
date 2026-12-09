import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Megaphone, Users } from "lucide-react";
import { allRows, errorText } from "../api";
import { useTrainerStore } from "../store";
import type {
  GymBootstrap,
  MemberDirectoryItem,
  TrainerMemberAssignment,
} from "../types";
import {
  EmptyCard,
  ErrorBox,
  LoadingStack,
  MembershipBadge,
  NoticeBox,
  PageHeading,
} from "../components/ui";

export function MembersPage({ bootstrap }: { bootstrap: GymBootstrap }) {
  const { gym, access } = bootstrap;
  const requestEpoch = useTrainerStore((s) => s.requestEpoch);
  const permissionNotice = useTrainerStore((s) => s.permissionNotice);
  const setPermissionNotice = useTrainerStore((s) => s.setPermissionNotice);

  const [members, setMembers] = useState<MemberDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const isAlsoStaff = access.roles.some((r) => r === "OWNER" || r === "CASHIER");

  useEffect(() => {
    const controller = new AbortController();
    const epochAtStart = requestEpoch;
    setLoading(true);
    setError(null);
    setMembers([]);

    const load = async () => {
      const [dir, assignments] = await Promise.all([
        allRows<MemberDirectoryItem>(`/gyms/${gym.id}/members`, controller.signal),
        isAlsoStaff
          ? allRows<TrainerMemberAssignment>(
              `/gyms/${gym.id}/assignments?type=member`,
              controller.signal,
            )
          : Promise.resolve(null),
      ]);

      if (controller.signal.aborted) return;
      if (useTrainerStore.getState().requestEpoch !== epochAtStart) return;

      if (assignments) {
        const assignedIds = new Set(
          assignments
            .filter((a) => a.trainerGymUserId === access.id)
            .map((a) => a.memberGymUserId),
        );
        setMembers(dir.filter((m) => assignedIds.has(m.id)));
      } else {
        setMembers(dir);
      }
    };

    load()
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(errorText(err, gym.timezone));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [gym.id, gym.timezone, access.id, isAlsoStaff, requestEpoch, reloadKey]);

  return (
    <div className="space-y-4">
      <PageHeading
        eyebrow="Assigned directory"
        title="Members"
        subtitle={`${members.length} assigned`}
      />

      {permissionNotice && (
        <NoticeBox
          message={permissionNotice}
          onDismiss={() => setPermissionNotice(null)}
        />
      )}

      <Link
        to="/members/announce"
        className="w-full flex items-center justify-center gap-2 min-h-[48px] rounded-2xl px-4 font-semibold text-sm btn-secondary shadow-xs"
      >
        <Megaphone size={18} aria-hidden="true" />
        <span>Message members</span>
      </Link>

      {loading ? (
        <LoadingStack />
      ) : error ? (
        <ErrorBox message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : members.length === 0 ? (
        <EmptyCard
          title="No assigned members"
          body="You will see members here once the gym owner assigns them to you."
        />
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs overflow-hidden">
          {members.map((member) => {
            const name =
              member.profile?.displayName ||
              member.memberNumber ||
              "Assigned member";
            return (
              <Link
                key={member.id}
                to={`/members/${member.id}`}
                state={{ member }}
                className="flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px] hover:bg-slate-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center shrink-0">
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-slate-900 truncate">
                      {name}
                    </p>
                    {member.memberNumber && (
                      <p className="text-xs text-slate-500 truncate">
                        #{member.memberNumber}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <MembershipBadge
                    accessStatus={member.status}
                    membershipStatus={member.membership?.status}
                  />
                  <ChevronRight size={18} className="text-slate-400" aria-hidden="true" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <p className="text-xs text-slate-500 flex items-center gap-1.5 px-1">
        <Users size={14} aria-hidden="true" />
        <span>Only members assigned to you by the gym owner appear here.</span>
      </p>
    </div>
  );
}
