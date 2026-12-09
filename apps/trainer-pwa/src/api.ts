import {
  ApiClientError,
  createApiClient,
  createAuthStore,
  type CursorPage,
} from "@gym/shared";
import { DateTime } from "luxon";

export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

let sessionExpiredHandler: (() => void) | null = null;

export function setOnSessionExpired(handler: () => void) {
  sessionExpiredHandler = handler;
}

export const api = createApiClient({
  baseUrl: apiBaseUrl,
  onSessionExpired: () => {
    auth.getState().clearSession();
    sessionExpiredHandler?.();
  },
});

export const auth = createAuthStore({ apiClient: api });

export async function allRows<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  let after: string | null = null;
  do {
    const page: CursorPage<T> = await api.get<CursorPage<T>>(path, {
      query: { limit: 100, after },
      signal,
      cache: "no-store",
    });
    items.push(...page.items);
    after = page.nextCursor;
  } while (after);
  return items;
}

export function nextGymDayLabel(timezone = "UTC"): string {
  const tomorrow = DateTime.now().setZone(timezone).plus({ days: 1 }).startOf("day");
  return tomorrow.isValid
    ? `${tomorrow.toFormat("ccc, d LLL")} (${timezone})`
    : "tomorrow in the gym's timezone";
}

export function errorText(err: unknown, timezone?: string): string {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "You are offline. Reconnect and try again.";
  }
  if (err instanceof ApiClientError) {
    switch (err.code) {
      case "INVALID_CREDENTIALS":
        return "Email or password is incorrect.";
      case "INVALID_INVITATION":
        return "This invitation is invalid, expired, or already redeemed.";
      case "GYM_INACTIVE":
        return "This gym is currently inactive.";
      case "INVITER_REVOKED":
        return "The owner who issued this invitation is no longer active.";
      case "IDENTITY_VERIFICATION_FAILED":
        return "Password did not match your existing account.";
      case "GYM_ACCESS_DENIED":
        return "Your active trainer access to this gym is no longer available.";
      case "MEMBER_ACCESS_DENIED":
        return "You are no longer assigned to this member.";
      case "MEMBER_NOT_FOUND":
        return "This member could not be found in the selected gym.";
      case "ROLE_REQUIRED":
        return "An active trainer role is required for this action.";
      case "DUPLICATE_OR_DAILY_LIMIT":
        return `You already sent today's announcement for this gym. You can send another starting ${nextGymDayLabel(timezone)}.`;
      case "NO_ELIGIBLE_RECIPIENTS":
        return "No assigned members currently have an active membership and active account.";
      case "TRAINER_AUDIENCE_AUTOMATIC":
        return "Trainer announcements automatically target your assigned active members.";
      case "RECIPIENTS_REQUIRED":
        return "This account also holds an Owner role, so the backend requires explicit recipients for announcements.";
      case "VALIDATION_ERROR": {
        const details = err.issues
          ?.map((i) => `${i.path.join(".") || "field"}: ${i.message}`)
          .join("; ");
        return details ? `Please check your input (${details}).` : "Please check your input.";
      }
      default:
        return err.code.replaceAll("_", " ");
    }
  }
  return err instanceof Error ? err.message : "Something went wrong. Please retry.";
}
