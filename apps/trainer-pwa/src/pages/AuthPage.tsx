import { useState, type FormEvent } from "react";
import { ArrowRight, Dumbbell, KeyRound, LogIn } from "lucide-react";
import { api, auth, errorText } from "../api";
import { ErrorBox } from "../components/ui";
import type { RedeemInvitationResponse } from "../types";

export function AuthPage({
  initialMode = "login",
  onAuthenticated,
}: {
  initialMode?: "login" | "invite";
  onAuthenticated?: () => void;
}) {
  const [mode, setMode] = useState<"login" | "invite">(initialMode);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!navigator.onLine) {
      setError("You are offline. Reconnect to sign in or accept an invitation.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") {
        await auth.getState().login(login, password);
      } else {
        const payload: Record<string, string> = {
          token: token.trim(),
          login: login.trim(),
          password,
        };
        if (displayName.trim()) {
          payload.displayName = displayName.trim();
        }
        const res = await api.post<RedeemInvitationResponse>(
          "/auth/invitations/redeem",
          payload,
          { skipAuth: true },
        );
        api.setAccessToken(res.accessToken);
        setToken("");
        await auth.getState().restoreSession();
      }
      setPassword("");
      onAuthenticated?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col justify-center px-4 py-8 bg-[var(--background)]">
      <div className="w-full max-w-md mx-auto">
        <div className="flex items-center gap-2.5 mb-6">
          <span
            className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-xs"
            style={{ background: "var(--primary)", color: "var(--on-primary)" }}
          >
            <Dumbbell size={22} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Trainer Pass</h1>
            <p className="text-xs text-slate-600">Multi-gym trainer companion</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-200/80 mb-5">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              mode === "login"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LogIn size={16} aria-hidden="true" />
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("invite");
              setError(null);
            }}
            className={`min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              mode === "invite"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <KeyRound size={16} aria-hidden="true" />
            Accept invite
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {mode === "login" ? "Welcome back" : "Redeem owner invitation"}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {mode === "login"
                ? "Sign in with your trainer email and password."
                : "Paste the invitation token shared by your gym owner. Existing users enter their current password; new users set one."}
            </p>
          </div>

          {mode === "invite" && (
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="invite-token">
                Invitation token
              </label>
              <textarea
                id="invite-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
                minLength={32}
                rows={3}
                autoComplete="off"
                placeholder="Paste the token from your gym owner"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-slate-900"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="auth-login">
              Email address
            </label>
            <input
              id="auth-login"
              type="email"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
              maxLength={254}
              autoComplete="email"
              placeholder="trainer@example.com"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-slate-900"
            />
          </div>

          {mode === "invite" && (
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="auth-display-name">
                Full name <span className="font-normal text-slate-500">(new accounts)</span>
              </label>
              <input
                id="auth-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={100}
                autoComplete="name"
                placeholder="Alex Rivera"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-slate-900"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="auth-password">
              {mode === "invite" ? "Password (existing or new, 12+ chars)" : "Password"}
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "invite" ? 12 : 1}
              maxLength={128}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-slate-900"
            />
          </div>

          {error && <ErrorBox message={error} />}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-2xl font-semibold text-base inline-flex items-center justify-center gap-2 btn-primary disabled:opacity-60"
          >
            <span>
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Accept invitation"}
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
