import { invoke } from "@tauri-apps/api/core";
import type {
  AnnualRevenueSummary,
  CreateStockMovementInput,
  StockMovementRecord,
  StockMovementType,
} from "./types";

export async function recordStockMovement(
  input: CreateStockMovementInput
): Promise<number> {
  return invoke<number>("cmd_record_stock_movement", { input });
}

export async function deleteStockMovement(id: number): Promise<void> {
  return invoke<void>("cmd_delete_stock_movement", { id });
}

export async function listStockMovements(params?: {
  year?: number | null;
  month?: number | null;
  movementType?: StockMovementType | null;
}): Promise<StockMovementRecord[]> {
  return invoke<StockMovementRecord[]>("cmd_list_stock_movements", {
    year: params?.year ?? null,
    month: params?.month ?? null,
    movementType: params?.movementType ?? null,
  });
}

export async function getAnnualRevenueSummary(
  year: number
): Promise<AnnualRevenueSummary> {
  return invoke<AnnualRevenueSummary>("cmd_get_annual_revenue_summary", { year });
}
