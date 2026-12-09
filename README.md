# Gym Trainer PWA (`apps/trainer-pwa`)

Mobile-first Progressive Web App for trainers in the multi-gym management system. Built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand, React Router, and Bun, reusing `@gym/shared` for auth, API requests, and response types.

## Setup & Running

1. Ensure the backend API (`GYM backend`) is running on `http://localhost:3000` (with MongoDB replica set ready).
2. Copy the environment template if you need a custom API base URL:
   ```sh
   cp apps/trainer-pwa/.env.example apps/trainer-pwa/.env
   ```
   By default `VITE_API_BASE_URL=/api/v1`, which uses the Vite dev/preview proxy to `http://localhost:3000` so same-site `HttpOnly` refresh cookies work without cross-origin issues.
3. Install dependencies and start the app:
   ```sh
   bun install
   bun run dev
   ```
   The dev server runs at `http://localhost:5175`.
4. Typecheck and production build:
   ```sh
   bun run typecheck
   bun run build
   bun run preview
   ```

## Verified Backend Contract & Documented Gaps

Inspected against `GYM backend` (`routes/`, `controllers/`, `validators/`, `serializers/`, `services/`, `model/`, `docs/openapi.json`):

1. **No Trainer Check-Out Workflow**: `model/attendance.model.ts` stores `checkedInAt`, `localDate`, `method`, and `recordedBy` with no `checkedOutAt` field or check-out endpoint. The app therefore displays check-in history only and does not expose a check-out action.
2. **`GET /gyms/:gymId/members/:id` Omits `profile`**: `controllers/people.controller.ts` (`getMember`) returns `{ ...gymUserView(gu), membership }`, omitting `profile` (`displayName`, `phone`). The directory endpoint (`GET /gyms/:gymId/members`) includes `profile`, so the app carries `profile.displayName` into member detail navigation and falls back to `Member #<memberNumber>` on direct reload.
3. **Multi-Role `OWNER` + `TRAINER` Account Caveats**:
   - `GET /gyms/:gymId/sessions` and `GET /gyms/:gymId/members` return all gym records when the user also holds `OWNER` or `CASHIER`. The app filters sessions by `trainerGymUserIds` and filters members using `GET /gyms/:gymId/assignments?type=member` when the user also holds `OWNER` or `CASHIER`.
   - `POST /gyms/:gymId/notifications` (`services/notifications.service.ts`) treats any user with `OWNER` role as an owner (`!gu.roles.includes("OWNER")`), which requires `memberGymUserIds` (`400 RECIPIENTS_REQUIRED`). Pure `TRAINER` accounts (or `TRAINER` + `MEMBER` / `CASHIER`) automatically target assigned active members and must omit `memberGymUserIds`.
4. **Trainer Daily Announcement Limit**: Enforced by a unique index on `TrainerDailySend` (`gymId`, `trainerGymUserId`, `localDate`). A second send on the same gym-local day returns `409 DUPLICATE_OR_DAILY_LIMIT`; the app preserves the draft and tells the trainer when they can try again.
5. **Public Directory Visibility**: Controlled exclusively by the Owner via `PUT /gyms/:gymId/trainers/:id/public-profile`. Trainers can edit `displayName`, `bio`, and `specialties` via `PATCH /gyms/:gymId/trainer-profile` and see their read-only `trainerVisible` status.
