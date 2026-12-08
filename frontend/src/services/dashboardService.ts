// AI-IMPLEMENTED
import { apiFetch } from "./api";
import type { DashboardSummary, MovementsByPeriod } from "@/types";

export const getDashboardSummary = () => apiFetch<{ data: DashboardSummary }>("/dashboard/summary");

export const getMovementsByPeriod = (days: number) =>
  apiFetch<{ data: MovementsByPeriod }>(`/dashboard/movements-by-period?days=${days}`);
