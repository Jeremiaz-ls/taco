import { apiFetch } from "./api";
import type { AppUser, SessionUser, UserRole } from "@/types";

export const login = (email: string, password: string) =>
  apiFetch<{ data: { token: string; user: SessionUser } }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
export const logoutRequest = () => apiFetch<null>("/auth/logout", { method: "POST" });
export const changePassword = (currentPassword: string, newPassword: string) =>
  apiFetch<null>("/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
export const fetchMe = () => apiFetch<{ data: SessionUser }>("/auth/me");

export const listUsers = () => apiFetch<{ data: AppUser[] }>("/users");
export const createUser = (input: { name: string; email: string; password: string; role: UserRole }) =>
  apiFetch<{ data: AppUser }>("/users", { method: "POST", body: JSON.stringify(input) });
export const updateUser = (id: number, input: Partial<{ name: string; email: string; password: string; role: UserRole; active: boolean }>) =>
  apiFetch<{ data: AppUser }>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(input) });
export const deleteUser = (id: number) => apiFetch<null>(`/users/${id}`, { method: "DELETE" });
