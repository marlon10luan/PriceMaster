export type LicenseState =
  | "Valid"
  | "NotActivated"
  | "Expired"
  | "InvalidMachine"
  | "InvalidSignature";

export interface LicensePayload {
  license_id: string;
  customer_name: string;
  customer_document: string;
  plan_name: string;
  machine_id: string;
  modules: string[];
  issued_at: string;
  expires_at: string | null;
  max_users: number | null;
  is_sales_demo?: boolean;
}

export interface LicenseStatus {
  state: LicenseState;
  message: string;
  machine_id: string;
  enabled_modules: string[];
  payload: LicensePayload | null;
}
