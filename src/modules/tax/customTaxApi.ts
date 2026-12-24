import { invoke } from "@tauri-apps/api/core";

export interface CustomTaxPresetRecord {
  id: number | null;
  name: string;
  description: string;
  purchase_credit_rate_pct: string;
  components_json: string;
  updated_at?: string | null;
}

export async function listCustomTaxPresets(): Promise<CustomTaxPresetRecord[]> {
  return invoke<CustomTaxPresetRecord[]>("cmd_list_custom_tax_presets");
}

export async function upsertCustomTaxPreset(
  preset: CustomTaxPresetRecord
): Promise<number> {
  return invoke<number>("cmd_upsert_custom_tax_preset", { preset });
}

export async function deleteCustomTaxPreset(id: number): Promise<void> {
  return invoke<void>("cmd_delete_custom_tax_preset", { id });
}
