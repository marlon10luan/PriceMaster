export type UserRole =
  | "admin"
  | "finance"
  | "sales"
  | "inventory"
  | "fiscal"
  | "custom";

export interface UserPublic {
  id: number;
  name: string;
  username: string;
  role: UserRole;
  permissions: string[];
  active: boolean;
  created_at: string;
}

export interface AuthStatus {
  access_control_enabled: boolean;
  current_user: UserPublic | null;
  total_users: number;
  max_users: number | null;
}

export interface UpsertUserInput {
  id: number | null;
  name: string;
  username: string;
  password: string | null;
  role: UserRole;
  permissions: string[];
  active: boolean;
}
