import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { store } from "@/store";
import { setAccessToken, logout } from "@/store/authSlice";
import { getRefreshToken, saveRefreshToken, clearRefreshToken } from "@/lib/tokenStorage";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

// 1) Attach access token to every request
api.interceptors.request.use((config) => {
  const token = store.getState().auth.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 2) On 401 → rotate refresh token once, then retry queued requests
let isRefreshing = false;
let queue: Array<(token: string) => void> = [];

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status !== 401 || original._retry) return Promise.reject(error);
    // Never try to refresh from login/refresh endpoints themselves
    if (original.url?.includes("/auth/login") || original.url?.includes("/auth/refresh"))
      return Promise.reject(error);

    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      store.dispatch(logout());
      return Promise.reject(error);
    }

    // If a refresh is already running, queue this request
    if (isRefreshing) {
      return new Promise((resolve) => {
        queue.push((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          original._retry = true;
          resolve(api(original));
        });
      });
    }

    isRefreshing = true;
    original._retry = true;
    try {
      // Raw axios (no interceptors) to avoid recursion
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/auth/refresh`, {
        refresh_token: refreshToken,
      });
      saveRefreshToken(data.refresh_token);          // rotation!
      store.dispatch(setAccessToken(data.access_token));
      queue.forEach((cb) => cb(data.access_token));  // replay queued requests
      queue = [];
      original.headers.Authorization = `Bearer ${data.access_token}`;
      return api(original);
    } catch (e) {
      clearRefreshToken();
      store.dispatch(logout());
      return Promise.reject(e);
    } finally {
      isRefreshing = false;
    }
  }
);