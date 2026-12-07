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

// Datas "AAAA-MM-DD" (sem horário): formata sem converter fuso, para não mostrar o dia anterior.
export const formatDateOnly = (value: string | null) => (value ? value.split("-").reverse().join("/") : "—");

export const REQUEST_STATUS_LABEL = { PENDENTE: "Pendente", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" } as const;
export const PURCHASE_STATUS_LABEL = {
  SOLICITADA: "Solicitada", EM_ANDAMENTO: "Em andamento", AGUARDANDO_ENTREGA: "Aguardando entrega", RECEBIDA: "Recebida", CANCELADA: "Cancelada",
} as const;
export const HISTORY_KIND_LABEL = {
  ENTRADA: "Entrada", SAIDA: "Saída", RETIRADA_IMEDIATA: "Retirada imediata", SOLICITACAO: "Solicitação antecipada", CONFIRMACAO_RETIRADA: "Confirmação de retirada",
  CANCELAMENTO: "Cancelamento", RECEBIMENTO_COMPRA: "Recebimento de compra", AJUSTE: "Ajuste de estoque", COMPRA_SOLICITADA: "Compra solicitada", COMPRA_STATUS: "Status da compra",
} as const;
