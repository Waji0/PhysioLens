// FYP compromise: sessionStorage survives page reloads, clears on browser close.
// Production upgrade path: move refresh token to an HttpOnly Secure cookie (backend-set).
const KEY = "physio.refresh_token";

export const getRefreshToken = () => sessionStorage.getItem(KEY);
export const saveRefreshToken = (t: string) => sessionStorage.setItem(KEY, t);
export const clearRefreshToken = () => sessionStorage.removeItem(KEY);