import { invoke } from "@tauri-apps/api/core";
import type { LicenseStatus } from "./types";

export async function getLicenseStatus(): Promise<LicenseStatus> {
  return invoke<LicenseStatus>("cmd_get_license_status");
}

export async function activateLicense(licenseKey: string): Promise<LicenseStatus> {
  return invoke<LicenseStatus>("cmd_activate_license", { licenseKey });
}

export async function deactivateLicense(): Promise<LicenseStatus> {
  return invoke<LicenseStatus>("cmd_deactivate_license");
}
