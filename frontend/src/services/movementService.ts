// AI-IMPLEMENTED
import { apiFetch } from "./api";
import type { Material, MovementFilters, MovementInput, StockMovement } from "@/types";

export function listMovements(filters: MovementFilters = {}) {
  const params = new URLSearchParams();
  if (filters.materialId) params.set("materialId", String(filters.materialId));
  if (filters.type) params.set("type", filters.type);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  params.set("limit", String(filters.limit ?? 100));
  return apiFetch<{ data: StockMovement[] }>(`/movements?${params.toString()}`);
}

// Devolve a movimentação criada e o material já com o saldo atualizado.
export const createMovement = (input: MovementInput) =>
  apiFetch<{ data: StockMovement; material: Material }>("/movements", { method: "POST", body: JSON.stringify(input) });
