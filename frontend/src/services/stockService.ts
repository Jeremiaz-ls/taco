// Chamadas da API para retiradas/solicitações, compras, entradas e histórico.
import { apiFetch } from "./api";
import type { HistoryEvent, MaterialRequest, Purchase, PurchaseInput, PurchaseStatus, RequestInput } from "@/types";

function qs(params: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
const post = <T>(path: string, body?: unknown) => apiFetch<{ data: T }>(path, { method: "POST", body: JSON.stringify(body ?? {}) });

export const listLocations = () => apiFetch<{ data: { value: string; label: string }[] }>("/locations");

export const listRequests = (f: { status?: string; materialId?: string; collaborator?: string; location?: string; from?: string; to?: string }) =>
  apiFetch<{ data: MaterialRequest[]; total: number }>(`/requests${qs(f)}`);
export const createRequest = (input: RequestInput) => post<MaterialRequest>("/requests", input);
export const createWithdrawal = (input: RequestInput) => post<MaterialRequest>("/withdrawals", input);
export const confirmRequest = (id: number) => post<MaterialRequest>(`/requests/${id}/confirm`);
export const cancelRequest = (id: number, reason?: string) => post<MaterialRequest>(`/requests/${id}/cancel`, { reason });

export const listPurchases = (f: { status?: string; materialId?: string; from?: string; to?: string }) =>
  apiFetch<{ data: Purchase[]; total: number }>(`/purchases${qs(f)}`);
export const createPurchase = (input: PurchaseInput) => post<Purchase>("/purchases", input);
export const changePurchaseStatus = (id: number, status: PurchaseStatus, note?: string) =>
  apiFetch<{ data: Purchase }>(`/purchases/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, note }) });
export const receivePurchase = (id: number, quantity?: number, note?: string) => post<Purchase>(`/purchases/${id}/receive`, { quantity, note });

export const registerEntry = (input: { materialId: number; quantity: number; note?: string }) => post("/movements", { type: "ENTRADA", ...input });
export const registerAdjustment = (input: { materialId: number; quantity: number; direction: "AUMENTAR" | "DIMINUIR"; note: string }) =>
  post("/movements", { type: "AJUSTE", ...input });

export const listHistory = (f: { kind?: string; materialId?: string; performedBy?: string; collaborator?: string; from?: string; to?: string }) =>
  apiFetch<{ data: HistoryEvent[]; total: number }>(`/history${qs(f)}`);
