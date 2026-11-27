import { useEffect } from "react";
import { api } from "@/api/client";
import { authApi } from "@/api/auth";
import { useAppDispatch } from "@/store";
import { setAccessToken, setCredentials, markUnauthenticated } from "@/store/authSlice";
import { getRefreshToken, saveRefreshToken, clearRefreshToken } from "@/lib/tokenStorage";
import type { TokenResponse } from "@/types/auth";

export function useInitAuth() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    (async () => {
      const rt = getRefreshToken();
      if (!rt) return dispatch(markUnauthenticated());

      try {
        const { data } = await api.post<TokenResponse>("/auth/refresh", { refresh_token: rt });
        saveRefreshToken(data.refresh_token);
        dispatch(setAccessToken(data.access_token));
        const user = await authApi.me();
        dispatch(setCredentials({ user, accessToken: data.access_token }));
      } catch {
        clearRefreshToken();
        dispatch(markUnauthenticated());
      }
    })();
  }, [dispatch]);
}