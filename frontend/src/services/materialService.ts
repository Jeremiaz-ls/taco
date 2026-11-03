// AI-IMPLEMENTED
import { apiFetch } from "./api";
import type { Category, Material, MaterialInput } from "@/types";

export interface MaterialFilters {
  search?: string;
  // TEAM-TO-IMPLEMENT (TACO-005): adicionar categoryId, status, sortBy e order
  // aqui e repassá-los na query string em listMaterials().
}

export async function listMaterials(filters: MaterialFilters = {}) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  const query = params.toString();
  return apiFetch<{ data: Material[]; total: number }>(`/materials${query ? `?${query}` : ""}`);
}

export async function createMaterial(input: MaterialInput) {
  return apiFetch<{ data: Material }>("/materials", { method: "POST", body: JSON.stringify(input) });
}

// TEAM-TO-REVIEW (TACO-004)
// A função já chama PUT /api/materials/:id, mas o backend ainda responde 501.
// Nenhuma tela usa esta função hoje; ela só será chamada depois que a edição for ligada.
export async function updateMaterial(id: number, input: Omit<MaterialInput, "currentQuantity">) {
  return apiFetch<{ data: Material }>(`/materials/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

export async function listCategories() {
  return apiFetch<{ data: Category[] }>("/categories");
}
