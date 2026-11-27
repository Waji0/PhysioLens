export type UserRole = "PATIENT" | "PHYSIOTHERAPIST" | "ORTHOPEDIC_DOCTOR" | "ADMIN";

export interface UserRead {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_email_verified: boolean;
  approval_status: string;
  mfa_enabled: boolean;
  mobile?: string | null;
  address?: string | null;
  dob?: string | null;
  gender?: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}