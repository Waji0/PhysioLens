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
  last_login_at?: string | null;
}

export interface PatientProfileData {
  medical_history: string[];
  emergency_contact?: string | null;
  current_streak: number;
  longest_streak: number;
}

export interface PhysioProfileData {
  license_number: string;
  specialization: string;
  experience_years: number;
  is_accepting_patients: boolean;
}

export interface DoctorProfileData {
  license_number: string;
  specialization: string;
  hospital_affiliation?: string | null;
}

export interface UserProfileRead extends UserRead {
  joined_at?: string | null;
  patient_profile?: PatientProfileData | null;
  physio_profile?: PhysioProfileData | null;
  doctor_profile?: DoctorProfileData | null;
}

export interface UserProfileUpdate {
  full_name?: string;
  mobile?: string | null;
  address?: string | null;
  dob?: string | null;
  gender?: string | null;
  emergency_contact?: string | null;
  medical_history?: string[];
  specialization?: string;
  experience_years?: number;
  is_accepting_patients?: boolean;
  hospital_affiliation?: string | null;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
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
