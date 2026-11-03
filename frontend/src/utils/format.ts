// AI-IMPLEMENTED
import type { UnitOfMeasure } from "@/types";

const UNIT_LABELS: Record<UnitOfMeasure, string> = {
  UNIDADE: "unidade",
  METRO: "metro",
  ROLO: "rolo",
  PACOTE: "pacote",
};

export const UNIT_OPTIONS = (Object.keys(UNIT_LABELS) as UnitOfMeasure[]).map((value) => ({
  value,
  label: UNIT_LABELS[value][0].toUpperCase() + UNIT_LABELS[value].slice(1),
}));

export function formatQuantity(quantity: number, unit: UnitOfMeasure) {
  const label = UNIT_LABELS[unit];
  return `${quantity.toLocaleString("pt-BR")} ${quantity === 1 ? label : label + "s"}`;
}

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => dateOnly.format(new Date(iso));
