// AI-IMPLEMENTED
import { apiFetch } from "./api";
import type { DashboardSummary, StockMovement } from "@/types";

export const getDashboardSummary = () => apiFetch<{ data: DashboardSummary }>("/dashboard/summary");

export const listMovements = (limit = 50) => apiFetch<{ data: StockMovement[] }>(`/movements?limit=${limit}`);
