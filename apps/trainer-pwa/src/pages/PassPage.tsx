import { useCallback, useEffect, useRef, useState } from "react";
import { Check, QrCode, RefreshCw, WifiOff } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { allRows, api, errorText } from "../api";
import { useTrainerStore } from "../store";
import type { AttendanceRecord, GymBootstrap, QrPassResponse } from "../types";
import { formatCountdown, formatDateTime } from "../utils/date";
import { EmptyCard, ErrorBox, LoadingStack, PageHeading } from "../components/ui";

interface ActiveQr {
  token: string;
  expiresAtMs: number;
}

export function PassPage({ bootstrap }: { bootstrap: GymBootstrap }) {
  const { gym, access } = bootstrap;
  const requestEpoch = useTrainerStore((s) => s.requestEpoch);

  const [qr, setQr] = useState<ActiveQr | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [qrBusy, setQrBusy] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);

  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [attLoading, setAttLoading] = useState(true);
  const [attError, setAttError] = useState<string | null>(null);
  const [attReload, setAttReload] = useState(0);

  const aliveRef = useRef(true);
  const epochRef = useRef(requestEpoch);
  epochRef.current = requestEpoch;

  const generateQr = useCallback(async () => {
    if (!navigator.onLine) {
      setQr(null);
      setQrError("Live connection required to generate a check-in QR pass.");
      return;
    }

    const epochAtStart = epochRef.current;
    setQrBusy(true);
    setQr(null);
    setQrError(null);

    try {
      const requestedAt = Date.now();
      const res = await api.post<QrPassResponse>(
        `/me/gyms/${gym.id}/qr`,
        { subjectType: "TRAINER" },
        { cache: "no-store" },
      );

      if (!aliveRef.current || epochRef.current !== epochAtStart) return;

      const current = Date.now();
      setNowMs(current);
      setQr({
        token: res.token,
        expiresAtMs: requestedAt + res.expiresIn * 1000,
      });
    } catch (err) {
      if (!aliveRef.current || epochRef.current !== epochAtStart) return;
      setQrError(errorText(err, gym.timezone));
    } finally {
      if (aliveRef.current && epochRef.current === epochAtStart) {
        setQrBusy(false);
      }
    }
  }, [gym.id, gym.timezone]);

  useEffect(() => {
    aliveRef.current = true;
    void generateQr();

    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      setQr((prev) => (prev && prev.expiresAtMs <= current ? null : prev));
    }, 500);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const current = Date.now();
        setNowMs(current);
        setQr((prev) => (prev && prev.expiresAtMs <= current ? null : prev));
      }
    };

    const handleOffline = () => {
      setQr(null);
      setQrError("You are offline. Reconnect, then generate a new QR pass.");
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("offline", handleOffline);

    // Clear the QR immediately on leaving the screen or switching gyms.
    return () => {
      aliveRef.current = false;
      setQr(null);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("offline", handleOffline);
    };
  }, [generateQr]);

  useEffect(() => {
    const controller = new AbortController();
    const epochAtStart = requestEpoch;
    setAttLoading(true);
    setAttError(null);
    setAttendance([]);

    allRows<AttendanceRecord>(`/me/gyms/${gym.id}/attendance`, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        if (useTrainerStore.getState().requestEpoch !== epochAtStart) return;

        // Filter by TRAINER subject type when the backend includes subjectType.
        const trainerRows = rows
          .filter((r) => !r.subjectType || r.subjectType === "TRAINER")
          .sort((a, b) => +new Date(b.checkedInAt) - +new Date(a.checkedInAt));
        setAttendance(trainerRows);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setAttError(errorText(err, gym.timezone));
      })
      .finally(() => {
        if (!controller.signal.aborted) setAttLoading(false);
      });

    return () => controller.abort();
  }, [gym.id, gym.timezone, access.id, requestEpoch, attReload]);

  const secondsLeft = qr ? Math.max(0, Math.ceil((qr.expiresAtMs - nowMs) / 1000)) : 0;
  const hasValidQr = Boolean(qr && secondsLeft > 0);

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={gym.name}
        title="My pass"
        subtitle="Ask the front desk to scan your code."
      />

      <section
        aria-label="Trainer check-in QR pass"
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col items-center text-center gap-4"
      >
        {/* Keep the QR surface completely still and high-contrast white with a quiet border */}
        <div className="w-full max-w-[272px] aspect-square rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-center">
          {hasValidQr && qr ? (
            <QRCodeSVG
              id="trainer-check-in-qr"
              value={qr.token}
              size={232}
              marginSize={4}
              level="M"
              bgColor="#ffffff"
              fgColor="#000000"
              title="Trainer check-in QR code"
            />
          ) : qrBusy ? (
            <div
              className="w-full h-full rounded-xl bg-slate-100 animate-pulse flex items-center justify-center text-xs font-medium text-slate-500"
              role="status"
            >
              Generating pass…
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2">
              {!navigator.onLine ? (
                <WifiOff size={40} className="text-slate-400" aria-hidden="true" />
              ) : (
                <QrCode size={40} className="text-slate-400" aria-hidden="true" />
              )}
              <p className="text-sm font-medium text-slate-700">
                {qrError ? "Pass unavailable" : "Your QR code has expired."}
              </p>
              <button
                type="button"
                onClick={() => void generateQr()}
                className="min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 btn-primary"
              >
                <RefreshCw size={16} aria-hidden="true" />
                <span>Generate new QR</span>
              </button>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p
            role="timer"
            aria-live="polite"
            className="text-base font-bold text-slate-900 tabular-nums"
          >
            {hasValidQr
              ? `Valid for ${formatCountdown(secondsLeft)}`
              : qrBusy
                ? "Preparing pass…"
                : "No active code"}
          </p>
          <p className="text-xs text-slate-600">
            The Owner or Cashier records your check-in. Generating a pass does not record attendance.
          </p>
        </div>

        {hasValidQr && (
          <button
            type="button"
            onClick={() => void generateQr()}
            disabled={qrBusy}
            className="min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 btn-secondary"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Generate new QR</span>
          </button>
        )}

        {qrError && <div className="w-full text-left"><ErrorBox message={qrError} /></div>}
      </section>

      <section aria-labelledby="personal-attendance-heading" className="space-y-2.5">
        <h2
          id="personal-attendance-heading"
          className="text-xs font-bold uppercase tracking-wider text-slate-500"
        >
          Your check-in history
        </h2>

        {attLoading ? (
          <LoadingStack />
        ) : attError ? (
          <ErrorBox message={attError} onRetry={() => setAttReload((v) => v + 1)} />
        ) : attendance.length === 0 ? (
          <EmptyCard
            title="No check-ins recorded yet"
            body="Your visits appear here after the front desk scans your trainer pass."
          />
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs overflow-hidden">
            {attendance.map((rec) => (
              <div key={rec._id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <Check size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {formatDateTime(rec.checkedInAt, gym.timezone)}
                    </p>
                    <p className="text-xs text-slate-500">Checked in · {rec.method}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
