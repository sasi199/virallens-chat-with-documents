import { apiClient } from "@/lib/api/client";
import type { User } from "@/types/api";

type UserData = { user: User };

export const register = (data: { name: string; email: string; password: string }) =>
  apiClient.post<UserData>("/auth/register", data);

export const login = (data: { email: string; password: string }) =>
  apiClient.post<UserData>("/auth/login", data);

export const logout = () => apiClient.post<void>("/auth/logout");

export const getCurrentUser = async (signal: AbortSignal) =>
  (await apiClient.get<UserData>("/auth/me", { signal })).user;
