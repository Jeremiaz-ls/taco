// AI-IMPLEMENTED
import { apiFetch } from "./api";
import type { Category, Material, MaterialInput, StockStatus } from "@/types";

export type SortBy = "name" | "quantity" | "createdAt";

export interface MaterialFilters {
  search?: string;
  categoryId?: number;
  status?: StockStatus;
  sortBy?: SortBy;
  order?: "asc" | "desc";
}

export async function listMaterials(filters: MaterialFilters = {}) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.categoryId) params.set("categoryId", String(filters.categoryId));
  if (filters.status) params.set("status", filters.status);
  if (filters.sortBy) params.set("sortBy", filters.sortBy);
  if (filters.order) params.set("order", filters.order);
  const query = params.toString();
  return apiFetch<{ data: Material[]; total: number }>(`/materials${query ? `?${query}` : ""}`);
}

export const getMaterial = (id: number) => apiFetch<{ data: Material }>(`/materials/${id}`);

export const createMaterial = (input: MaterialInput) =>
  apiFetch<{ data: Material }>("/materials", { method: "POST", body: JSON.stringify(input) });

// O saldo não é editável: só entradas e saídas (movimentações) alteram a quantidade.
// "version" é a versão lida ao abrir o material: a API recusa (409) se outra pessoa já alterou o cadastro.
export const updateMaterial = (id: number, input: Omit<MaterialInput, "currentQuantity"> & { version: number }) =>
  apiFetch<{ data: Material }>(`/materials/${id}`, { method: "PUT", body: JSON.stringify(input) });

export const archiveMaterial = (id: number) =>
  apiFetch<{ data: Material }>(`/materials/${id}/archive`, { method: "PATCH" });

export const listCategories = () => apiFetch<{ data: Category[] }>("/categories");
