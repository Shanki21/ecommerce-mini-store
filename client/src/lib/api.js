import axios from "axios";
import { useAuth } from "../features/auth/store";
const baseURL = import.meta.env.VITE_API_URL || "/api";
export const api = axios.create({ baseURL, withCredentials: true });
const refreshClient = axios.create({ baseURL, withCredentials: true });
let refreshPromise;

// A single shared refresh prevents multiple concurrent requests rotating the same token.
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = refreshClient.post("/auth/refresh").then(({ data }) => {
      useAuth.getState().setSession(data);
      return data.accessToken;
    }).catch(error => {
      useAuth.getState().clear();
      throw error;
    }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

api.interceptors.request.use(config => {
  const token = useAuth.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(response => response, async error => {
  const original = error.config;
  if (!original || error.response?.status !== 401 || original._retry ||
    /\/auth\/(login|register|refresh|logout)$/.test(original.url || "")) throw error;
  original._retry = true;
  // If another request already replaced this token, retry directly.
  const current = useAuth.getState().accessToken;
  const previous = original.headers?.Authorization;
  const token = current && previous !== `Bearer ${current}` ? current : await refreshSession();
  original.headers.Authorization = `Bearer ${token}`;
  return api(original);
});

export const errorMessage = error =>
  error.response?.data?.message || error.message || "Something went wrong";