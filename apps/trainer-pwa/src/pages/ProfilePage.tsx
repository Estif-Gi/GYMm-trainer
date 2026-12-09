import { useState, type FormEvent } from "react";
import { CheckCircle2, Eye, EyeOff, LogOut, Save } from "lucide-react";
import { api, auth, errorText } from "../api";
import { useTrainerStore } from "../store";
import type { GymBootstrap, TrainerProfile, UserProfile } from "../types";
import { ErrorBox, PageHeading } from "../components/ui";

export function ProfilePage({
  user,
  bootstrap,
}: {
  user: UserProfile;
  bootstrap: GymBootstrap | null;
}) {
  const gyms = useTrainerStore((s) => s.gyms);
  const selectedGymId = useTrainerStore((s) => s.selectedGymId);
  const selectGym = useTrainerStore((s) => s.selectGym);
  const loadGyms = useTrainerStore((s) => s.loadGyms);
  const resetAll = useTrainerStore((s) => s.resetAll);

  // Account fields (/me)
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountSaved, setAccountSaved] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  // Gym-specific trainer profile fields (/gyms/:gymId/trainer-profile)
  const tp = bootstrap?.access.trainerProfile;
  const [pubName, setPubName] = useState(tp?.displayName || user.displayName);
  const [pubBio, setPubBio] = useState(tp?.bio ?? "");
  const [pubSpecialties, setPubSpecialties] = useState(
    (tp?.specialties ?? []).join(", "),
  );
  const [trainerBusy, setTrainerBusy] = useState(false);
  const [trainerSaved, setTrainerSaved] = useState(false);
  const [trainerError, setTrainerError] = useState<string | null>(null);

  const [signingOut, setSigningOut] = useState(false);

  async function saveAccount(e: FormEvent) {
    e.preventDefault();
    setAccountBusy(true);
    setAccountSaved(false);
    setAccountError(null);
    try {
      const payload: Record<string, string> = {
        displayName: displayName.trim(),
      };
      if (phone.trim()) payload.phone = phone.trim();
      if (bio.trim()) payload.bio = bio.trim();
      const updated = await api.patch<UserProfile>("/me", payload);
      auth.setState({ user: updated });
      setAccountSaved(true);
    } catch (err) {
      setAccountError(errorText(err, bootstrap?.gym.timezone));
    } finally {
      setAccountBusy(false);
    }
  }

  async function saveTrainerProfile(e: FormEvent) {
    e.preventDefault();
    if (!bootstrap) return;
    setTrainerBusy(true);
    setTrainerSaved(false);
    setTrainerError(null);
    try {
      const specialties = pubSpecialties
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      const payload: TrainerProfile = {
        displayName: pubName.trim(),
        specialties,
      };
      if (pubBio.trim()) payload.bio = pubBio.trim();

      await api.patch<TrainerProfile>(
        `/gyms/${bootstrap.gym.id}/trainer-profile`,
        payload,
      );
      await loadGyms(user.id);
      setTrainerSaved(true);
    } catch (err) {
      setTrainerError(errorText(err, bootstrap.gym.timezone));
    } finally {
      setTrainerBusy(false);
    }
  }

  async function handleLogout() {
    setSigningOut(true);
    resetAll();
    await auth.getState().logout();
    setSigningOut(false);
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={user.login}
        title="Profile"
        subtitle="Manage your account and gym trainer profile."
      />

      {gyms.length > 1 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <label
            htmlFor="profile-gym-select"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            Active gym
          </label>
          <select
            id="profile-gym-select"
            value={selectedGymId ?? ""}
            onChange={(e) => selectGym(e.target.value)}
            className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-900"
          >
            {gyms.map((g) => (
              <option key={g.gym.id} value={g.gym.id}>
                {g.gym.name}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* Account fields (/me) */}
      <form
        onSubmit={saveAccount}
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900">Account details</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Shared across your gyms. Phone is visible to gym staff.
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1" htmlFor="me-name">
            Full name
          </label>
          <input
            id="me-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            maxLength={100}
            className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1" htmlFor="me-phone">
            Phone
          </label>
          <input
            id="me-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={40}
            className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1" htmlFor="me-bio">
            Account bio
          </label>
          <textarea
            id="me-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={1000}
            rows={2}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900"
          />
        </div>

        {accountSaved && (
          <p className="text-sm font-semibold text-emerald-800 flex items-center gap-1.5" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            Account updated.
          </p>
        )}
        {accountError && <ErrorBox message={accountError} />}

        <button
          type="submit"
          disabled={accountBusy}
          className="min-h-[46px] px-5 rounded-2xl font-semibold text-sm inline-flex items-center gap-2 btn-secondary"
        >
          <Save size={16} aria-hidden="true" />
          <span>{accountBusy ? "Saving…" : "Save account"}</span>
        </button>
      </form>

      {/* Gym-specific trainer profile (/gyms/:gymId/trainer-profile) */}
      {bootstrap && (
        <form
          onSubmit={saveTrainerProfile}
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Public trainer profile · {bootstrap.gym.name}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                These fields appear in the gym's public directory when enabled by the owner.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 flex items-center gap-2 text-xs font-medium text-slate-700">
            {bootstrap.access.trainerVisible ? (
              <>
                <Eye size={15} className="text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Visible in public gym directory (controlled by Owner)</span>
              </>
            ) : (
              <>
                <EyeOff size={15} className="text-slate-500 shrink-0" aria-hidden="true" />
                <span>Hidden from public gym directory (controlled by Owner)</span>
              </>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1" htmlFor="tp-name">
              Public display name
            </label>
            <input
              id="tp-name"
              type="text"
              value={pubName}
              onChange={(e) => setPubName(e.target.value)}
              required
              maxLength={120}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1" htmlFor="tp-specialties">
              Public specialties <span className="font-normal text-slate-500">(comma-separated)</span>
            </label>
            <input
              id="tp-specialties"
              type="text"
              value={pubSpecialties}
              onChange={(e) => setPubSpecialties(e.target.value)}
              placeholder="Strength, Mobility, Conditioning"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1" htmlFor="tp-bio">
              Public bio
            </label>
            <textarea
              id="tp-bio"
              value={pubBio}
              onChange={(e) => setPubBio(e.target.value)}
              maxLength={2000}
              rows={3}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900"
            />
          </div>

          {trainerSaved && (
            <p className="text-sm font-semibold text-emerald-800 flex items-center gap-1.5" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              Trainer profile updated.
            </p>
          )}
          {trainerError && <ErrorBox message={trainerError} />}

          <button
            type="submit"
            disabled={trainerBusy}
            className="min-h-[46px] px-5 rounded-2xl font-semibold text-sm inline-flex items-center gap-2 btn-primary"
          >
            <Save size={16} aria-hidden="true" />
            <span>{trainerBusy ? "Saving…" : "Save trainer profile"}</span>
          </button>
        </form>
      )}

      <button
        type="button"
        disabled={signingOut}
        onClick={() => void handleLogout()}
        className="w-full min-h-[48px] rounded-2xl border border-red-200 bg-white text-red-700 font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-red-50"
      >
        <LogOut size={18} aria-hidden="true" />
        <span>{signingOut ? "Signing out…" : "Sign out"}</span>
      </button>
    </div>
  );
}
