import type { Role } from "./types";
export type StaffMember = { id: string; name: string; email: string; role: Role; version: number };
export type StaffInvitation = { id: string; email: string; role: Role; version: number; expiresAt: string; expired: boolean };
export type StaffDirectory = { members: StaffMember[]; invitations: StaffInvitation[] };
