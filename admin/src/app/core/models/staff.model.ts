import { AdminRole } from './user.model';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
}

export interface CreateStaffRequest {
  name: string;
  email: string;
  role: AdminRole;
}

export interface StaffInvitationActivationRequest {
  email: string;
  code: string;
  password: string;
}