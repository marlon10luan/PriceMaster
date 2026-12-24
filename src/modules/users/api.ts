import { invoke } from "@tauri-apps/api/core";
import type { AuthStatus, UpsertUserInput, UserPublic } from "./types";

export async function getAuthStatus(): Promise<AuthStatus> {
  return invoke<AuthStatus>("cmd_get_auth_status");
}

export async function loginUser(
  username: string,
  password: string
): Promise<UserPublic> {
  return invoke<UserPublic>("cmd_login", { username, password });
}

export async function logoutUser(): Promise<void> {
  return invoke<void>("cmd_logout");
}

export async function listUsers(): Promise<UserPublic[]> {
  return invoke<UserPublic[]>("cmd_list_users");
}

export async function upsertUser(input: UpsertUserInput): Promise<UserPublic> {
  return invoke<UserPublic>("cmd_upsert_user", { input });
}

export async function deleteUser(id: number): Promise<void> {
  return invoke<void>("cmd_delete_user", { id });
}
