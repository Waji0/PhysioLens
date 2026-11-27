import { api } from "./client";
import { saveRefreshToken, clearRefreshToken, getRefreshToken } from "@/lib/tokenStorage";
import type { LoginRequest, TokenResponse, UserRead } from "@/types/auth";

export const authApi = {
  login: async (body: LoginRequest) => {
    const { data } = await api.post<TokenResponse>("/auth/login", body);
    saveRefreshToken(data.refresh_token);
    return data;
  },

  me: () => api.get<UserRead>("/auth/me").then((r) => r.data),

  logout: async () => {
    const rt = getRefreshToken();
    if (rt) await api.post("/auth/logout", { refresh_token: rt }).catch(() => {});
    clearRefreshToken();
  },

  registerPatient: (body: unknown) => api.post("/auth/register/patient", body),
  registerPhysio: (body: unknown) => api.post("/auth/register/physio", body),
  registerDoctor: (body: unknown) => api.post("/auth/register/doctor", body),
};

export const roleHome = (role: UserRead["role"]) =>
  ({
    PATIENT: "/patient",
    PHYSIOTHERAPIST: "/physio",
    ORTHOPEDIC_DOCTOR: "/doctor",
    ADMIN: "/admin",
  })[role];
