import { create } from "zustand";
// Access tokens stay in memory. The HttpOnly refresh cookie survives a reload.
export const useAuth = create(set => ({
  user: null,
  accessToken: null,
  ready: false,
  setSession: data => set({ user: data.user, accessToken: data.accessToken, ready: true }),
  clear: () => set({ user: null, accessToken: null, ready: true })
}));