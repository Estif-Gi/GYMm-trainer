import type { Gym, GymTheme, UserProfile } from "@gym/shared";

export type GymRole = "OWNER" | "CASHIER" | "TRAINER" | "MEMBER";

export interface TrainerProfile {
  displayName: string;
  bio?: string;
  specialties: string[];
}

export interface GymUserAffiliation {
  id: string;
  gymId: string;
  userId: string;
  roles: GymRole[];
  status: "ACTIVE" | "INACTIVE";
  memberNumber?: string;
  joinedAt?: string;
  trainerProfile?: TrainerProfile;
  trainerVisible?: boolean;
}

export interface MembershipSummary {
  status: "ACTIVE" | "EXPIRING_SOON" | "EXPIRED" | "NO_MEMBERSHIP" | string;
  active: boolean;
  endAt?: string | null;
}

export interface GymBootstrap {
  gym: Gym;
  access: GymUserAffiliation;
  membership: MembershipSummary;
}

export interface ExerciseSession {
  _id: string;
  gymId: string;
  title: string;
  description?: string;
  sectionId?: string;
  trainerGymUserIds: string[];
  startsAt: string;
  endsAt: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELED";
}

export interface GymSection {
  _id: string;
  gymId: string;
  name: string;
  description?: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface MemberDirectoryItem extends GymUserAffiliation {
  profile: {
    displayName: string;
    phone?: string;
  } | null;
  membership: MembershipSummary;
}

export interface MemberDetail extends GymUserAffiliation {
  membership: MembershipSummary;
}

export interface TrainerMemberAssignment {
  _id: string;
  gymId: string;
  trainerGymUserId: string;
  memberGymUserId: string;
}

export interface AttendanceRecord {
  _id: string;
  gymId: string;
  subjectGymUserId: string;
  subjectType?: "MEMBER" | "TRAINER";
  checkedInAt: string;
  localDate: string;
  recordedBy: string;
  method: "QR" | "MANUAL";
}

export interface QrPassResponse {
  token: string;
  expiresIn: number;
}

export interface AnnouncementRequest {
  title: string;
  body: string;
}

export interface AnnouncementResponse {
  id: string;
  recipientCount: number;
}

export interface RedeemInvitationRequest {
  token: string;
  login: string;
  password: string;
  displayName?: string;
}

export interface RedeemInvitationResponse {
  accessToken: string;
  user: UserProfile;
}

export type { Gym, GymTheme, UserProfile };
