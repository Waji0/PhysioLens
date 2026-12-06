import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { UserRead } from "@/types/auth";

export type AuthStatus = "initializing" | "authenticated" | "unauthenticated";

interface AuthState {
  user: UserRead | null;
  accessToken: string | null;   // memory only — never persisted
  status: AuthStatus;
}

const initialState: AuthState = { user: null, accessToken: null, status: "initializing" };

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
    },
    setCredentials(state, action: PayloadAction<{ user: UserRead; accessToken: string }>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.status = "authenticated";
    },
    updateUser(state, action: PayloadAction<UserRead>) {
      state.user = action.payload;
    },
    markUnauthenticated(state) {
      state.status = "unauthenticated";
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.status = "unauthenticated";
    },
  },
});

export const { setAccessToken, setCredentials, updateUser, markUnauthenticated, logout } =
  authSlice.actions;
export default authSlice.reducer;
