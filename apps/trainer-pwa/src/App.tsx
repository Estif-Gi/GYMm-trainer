import { useEffect, useState, type CSSProperties } from "react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useStore } from "zustand";
import { MotionConfig, motion } from "framer-motion";
import {
  CalendarDays,
  Dumbbell,
  QrCode,
  RefreshCw,
  Sun,
  UserRound,
  Users,
  WifiOff,
} from "lucide-react";
import { auth, setOnSessionExpired } from "./api";
import { useTrainerStore } from "./store";
import { themeVars } from "./theme";
import type { GymBootstrap, UserProfile } from "./types";
import { ErrorBox } from "./components/ui";
import { AuthPage } from "./pages/AuthPage";
import { TodayPage } from "./pages/TodayPage";
import { SchedulePage, SessionDetailPage } from "./pages/SchedulePage";
import { MembersPage } from "./pages/MembersPage";
import { MemberDetailPage } from "./pages/MemberDetailPage";
import { PassPage } from "./pages/PassPage";
import { AnnouncePage } from "./pages/AnnouncePage";
import { ProfilePage } from "./pages/ProfilePage";

const NAV_TABS = [
  { to: "/", label: "Today", Icon: Sun, end: true },
  { to: "/schedule", label: "Schedule", Icon: CalendarDays, end: false },
  { to: "/members", label: "Members", Icon: Users, end: false },
  { to: "/pass", label: "My pass", Icon: QrCode, end: false },
  { to: "/profile", label: "Profile", Icon: UserRound, end: false },
] as const;

export function App() {
  const session = useStore(auth);
  const resetAll = useTrainerStore((s) => s.resetAll);
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    setOnSessionExpired(() => {
      useTrainerStore.getState().resetAll();
    });
    void auth.getState().restoreSession();

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (session.status === "unauthenticated") {
      resetAll();
    }
  }, [session.status, resetAll]);

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        {!online && (
          <div
            role="status"
            className="sticky top-0 z-50 bg-amber-900 text-amber-50 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 safe-top"
          >
            <WifiOff size={14} aria-hidden="true" />
            <span>
              You are offline. Reconnect to load live gym data, generate a pass, or message members.
            </span>
          </div>
        )}

        {session.status === "idle" || session.status === "restoring" ? (
          <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[var(--background)] text-slate-700 p-6">
            <Dumbbell size={28} className="animate-pulse" aria-hidden="true" />
            <p className="text-sm font-medium">Restoring your session…</p>
          </div>
        ) : session.status === "authenticated" && session.user ? (
          <AuthenticatedShell key={session.user.id} user={session.user} online={online} />
        ) : !online ? (
          <OfflineReconnectScreen onRetry={() => void auth.getState().restoreSession()} />
        ) : (
          <AuthPage />
        )}
      </BrowserRouter>
    </MotionConfig>
  );
}

function OfflineReconnectScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-[var(--background)] text-center">
      <div className="max-w-sm w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center mx-auto">
          <WifiOff size={24} aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">You’re offline</h1>
        <p className="text-sm text-slate-600">
          Trainer Pass requires a live connection to sign in, generate your QR pass, and load member schedules.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="w-full min-h-[48px] rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 btn-primary"
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>Reconnect</span>
        </button>
      </div>
    </div>
  );
}

function AuthenticatedShell({ user, online }: { user: UserProfile; online: boolean }) {
  const gyms = useTrainerStore((s) => s.gyms);
  const selectedGymId = useTrainerStore((s) => s.selectedGymId);
  const gymsStatus = useTrainerStore((s) => s.gymsStatus);
  const gymsError = useTrainerStore((s) => s.gymsError);
  const loadGyms = useTrainerStore((s) => s.loadGyms);
  const selectGym = useTrainerStore((s) => s.selectGym);
  const resetAll = useTrainerStore((s) => s.resetAll);

  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    void loadGyms(user.id);
  }, [user.id, loadGyms]);

  const selected: GymBootstrap | null =
    gyms.find((g) => g.gym.id === selectedGymId) ?? gyms[0] ?? null;

  const cssVars = themeVars(selected?.gym.theme) as CSSProperties;

  if (gymsStatus === "idle" || gymsStatus === "loading") {
    return (
      <div
        style={cssVars}
        className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[var(--background)] text-slate-700 p-6"
      >
        <Dumbbell size={28} className="animate-pulse" aria-hidden="true" />
        <p className="text-sm font-medium">Loading your gym…</p>
      </div>
    );
  }

  if (gymsStatus === "error") {
    if (!online) {
      return <OfflineReconnectScreen onRetry={() => void loadGyms(user.id)} />;
    }
    return (
      <div style={cssVars} className="min-h-dvh flex items-center justify-center p-4 bg-[var(--background)]">
        <div className="max-w-md w-full space-y-4">
          <ErrorBox
            message={gymsError || "Could not load your gyms."}
            onRetry={() => void loadGyms(user.id)}
          />
          <button
            type="button"
            onClick={() => {
              resetAll();
              void auth.getState().logout();
            }}
            className="w-full min-h-[46px] rounded-2xl border border-slate-300 bg-white text-sm font-semibold text-slate-800"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (showInvite) {
    return (
      <div style={cssVars}>
        <AuthPage
          initialMode="invite"
          onAuthenticated={() => {
            setShowInvite(false);
            void loadGyms(user.id);
          }}
        />
      </div>
    );
  }

  if (!selected) {
    return (
      <div
        style={cssVars}
        className="min-h-dvh flex items-center justify-center p-4 bg-[var(--background)]"
      >
        <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 text-center">
          <Dumbbell size={28} className="mx-auto text-slate-700" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-900">No active trainer gym</h1>
          <p className="text-sm text-slate-600">
            Your account ({user.login}) does not have an active TRAINER affiliation yet. Redeem an owner invitation or sign out.
          </p>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="w-full min-h-[48px] rounded-2xl font-semibold text-sm btn-primary"
            >
              Accept owner invitation
            </button>
            <button
              type="button"
              onClick={() => {
                resetAll();
                void auth.getState().logout();
              }}
              className="w-full min-h-[46px] rounded-2xl border border-slate-300 bg-white text-sm font-semibold text-slate-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TrainerWorkspace
      user={user}
      gyms={gyms}
      selected={selected}
      onSelectGym={selectGym}
      cssVars={cssVars}
    />
  );
}

function TrainerWorkspace({
  user,
  gyms,
  selected,
  onSelectGym,
  cssVars,
}: {
  user: UserProfile;
  gyms: GymBootstrap[];
  selected: GymBootstrap;
  onSelectGym: (gymId: string) => void;
  cssVars: CSSProperties;
}) {
  const location = useLocation();
  const routeKey = `${selected.gym.id}:${location.pathname}`;

  return (
    <div
      style={cssVars}
      className="min-h-dvh flex flex-col bg-[var(--background)] text-slate-900"
    >
      <header
        className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs safe-top"
      >
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: "var(--primary)", color: "var(--on-primary)" }}
            >
              <Dumbbell size={16} aria-hidden="true" />
            </span>
            {gyms.length > 1 ? (
              <label className="min-w-0 flex-1">
                <span className="sr-only">Selected gym</span>
                <select
                  value={selected.gym.id}
                  onChange={(e) => onSelectGym(e.target.value)}
                  className="min-h-[44px] max-w-full bg-transparent font-bold text-base text-slate-900 pr-2 truncate focus:outline-none"
                >
                  {gyms.map((g) => (
                    <option key={g.gym.id} value={g.gym.id}>
                      {g.gym.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="font-bold text-base text-slate-900 truncate">
                {selected.gym.name}
              </span>
            )}
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 shrink-0">
            Trainer
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-24">
        <motion.div
          key={routeKey}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14 }}
        >
          <Routes>
            <Route path="/" element={<TodayPage bootstrap={selected} />} />
            <Route path="/schedule" element={<SchedulePage bootstrap={selected} />} />
            <Route
              path="/schedule/:sessionId"
              element={<SessionDetailPage bootstrap={selected} />}
            />
            <Route path="/members" element={<MembersPage bootstrap={selected} />} />
            <Route
              path="/members/announce"
              element={<AnnouncePage accountId={user.id} bootstrap={selected} />}
            />
            <Route
              path="/members/:memberId"
              element={<MemberDetailPage bootstrap={selected} />}
            />
            <Route
              path="/pass"
              element={<PassPage key={selected.gym.id} bootstrap={selected} />}
            />
            <Route
              path="/profile"
              element={<ProfilePage key={`${user.id}:${selected.gym.id}`} user={user} bootstrap={selected} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </main>

      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-xs safe-bottom"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5">
          {NAV_TABS.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-h-[56px] px-1 text-[11px] font-semibold transition-colors ${
                  isActive ? "text-slate-950" : "text-slate-500 hover:text-slate-800"
                }`
              }
              style={({ isActive }) =>
                isActive ? { color: "var(--primary)" } : undefined
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`px-3 py-1 rounded-full transition-colors ${
                      isActive ? "bg-slate-100" : ""
                    }`}
                  >
                    <Icon size={20} strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                  </span>
                  <span className="truncate max-w-full">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default App;
