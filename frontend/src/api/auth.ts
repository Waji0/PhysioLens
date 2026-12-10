import { api } from "./client";
import { saveRefreshToken, clearRefreshToken, getRefreshToken } from "@/lib/tokenStorage";
import type {
  ChangePasswordRequest,
  LoginRequest,
  TokenResponse,
  UserProfileRead,
  UserProfileUpdate,
  UserRead,
} from "@/types/auth";

export const authApi = {
  login: async (body: LoginRequest) => {
    const { data } = await api.post<TokenResponse>("/auth/login", body);
    saveRefreshToken(data.refresh_token);
    return data;
  },

  me: () => api.get<UserRead>("/auth/me").then((r) => r.data),

  getProfile: () => api.get<UserProfileRead>("/auth/profile").then((r) => r.data),

  updateProfile: (body: UserProfileUpdate) =>
    api.put<UserProfileRead>("/auth/profile", body).then((r) => r.data),

  changePassword: (body: ChangePasswordRequest) =>
    api.post<{ message: string }>("/auth/change-password", body).then((r) => r.data),

  logout: async () => {
    const rt = getRefreshToken();
    if (rt) await api.post("/auth/logout", { refresh_token: rt }).catch(() => {});
    clearRefreshToken();
  },

  registerPatient: (body: unknown) => api.post("/auth/register/patient", body),
  registerPhysio: (body: unknown) => api.post("/auth/register/physio", body),
  registerDoctor: (body: unknown) => api.post("/auth/register/doctor", body),

  verifyEmail: (token: string) =>
    api.post<{ message: string }>("/auth/verify-email", { token }).then((r) => r.data),

  resendVerification: (email: string) =>
    api.post<{ message: string }>("/auth/resend-verification", { email }).then((r) => r.data),

  forgotPassword: (email: string) =>
    api.post<{ message: string }>("/auth/forgot-password", { email }).then((r) => r.data),

  resetPassword: (token: string, new_password: string) =>
    api
      .post<{ message: string }>("/auth/reset-password", { token, new_password })
      .then((r) => r.data),
};

export const roleHome = (role: UserRead["role"]) =>
  ({
    PATIENT: "/patient",
    PHYSIOTHERAPIST: "/physio",
    ORTHOPEDIC_DOCTOR: "/doctor",
    ADMIN: "/admin",
  })[role];

const SHARED_AUTH_PATHS = ["/profile"];

export const canRoleAccessPath = (
  role: UserRead["role"],
  pathname?: string
): boolean => {
  if (!pathname) return false;
  if (SHARED_AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  const home = roleHome(role);
  return pathname === home || pathname.startsWith(`${home}/`);
};
