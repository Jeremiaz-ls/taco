// AI-IMPLEMENTED
// Tipos que espelham as respostas da API (veja src/services/ no backend).
export type UnitOfMeasure = "UNIDADE" | "METRO" | "ROLO" | "PACOTE";
export type StockStatus = "OK" | "LOW" | "OUT";
export type MovementType = "ENTRADA" | "SAIDA";

export interface Category {
  id: number;
  name: string;
}

export interface Material {
  id: number;
  name: string;
  categoryId: number;
  category?: Category;
  currentQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  // Versão do cadastro (controle de concorrência na edição).
  version: number;
  minimumQuantity: number;
  unit: UnitOfMeasure;
  description: string | null;
  active: boolean;
  stockStatus: StockStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialInput {
  name: string;
  categoryId: number;
  currentQuantity: number;
  minimumQuantity: number;
  unit: UnitOfMeasure;
  description?: string;
}

export interface StockMovement {
  id: number;
  type: MovementType;
  quantity: number;
  note: string | null;
  createdAt: string;
  material?: { id: number; name: string; unit: UnitOfMeasure };
}

export interface AttentionItem {
  id: number;
  name: string;
  category: string;
  unit: UnitOfMeasure;
  currentQuantity: number;
  minimumQuantity: number;
  stockStatus: StockStatus;
}

export interface DashboardSummary {
  totalMaterials: number;
  lowStock: number;
  outOfStock: number;
  materialsByCategory: { category: string; total: number }[];
  attentionItems: AttentionItem[];
  recentMovements: StockMovement[];
}

// ---- Retiradas, compras e histórico ----
export type UsageLocation = "PATRIMONIAL" | "PCM" | "OUTROS";
export type RequestStatus = "PENDENTE" | "CONCLUIDA" | "CANCELADA";
export type PurchaseStatus = "SOLICITADA" | "EM_ANDAMENTO" | "AGUARDANDO_ENTREGA" | "RECEBIDA" | "CANCELADA";
export type HistoryKind =
  | "ENTRADA" | "SAIDA" | "RETIRADA_IMEDIATA" | "SOLICITACAO" | "CONFIRMACAO_RETIRADA" | "CANCELAMENTO"
  | "RECEBIMENTO_COMPRA" | "AJUSTE" | "COMPRA_SOLICITADA" | "COMPRA_STATUS";

type MaterialRef = { id: number; name: string; unit: UnitOfMeasure };

export interface MaterialRequest {
  id: number;
  materialId: number;
  material?: MaterialRef;
  quantity: number;
  status: RequestStatus;
  mode: "ANTECIPADA" | "IMEDIATA";
  collaborator: string;
  requester: string;
  location: UsageLocation;
  locationOther: string | null;
  locationLabel: string;
  notes: string | null;
  requestedAt: string;
  expectedDate: string | null;
  withdrawnAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdByName: string | null;
  confirmedByName: string | null;
  cancelledByName: string | null;
}

export interface RequestInput {
  materialId: number;
  quantity: number;
  collaborator: string;
  requester: string;
  location: UsageLocation;
  locationOther?: string;
  expectedDate?: string;
  notes?: string;
}

export interface Purchase {
  id: number;
  materialId: number;
  material?: MaterialRef;
  quantity: number;
  requestedAt: string;
  requestedBy: string;
  supplier: string | null;
  expectedDelivery: string | null;
  status: PurchaseStatus;
  notes: string | null;
  elapsedDays: number;
  receivedAt: string | null;
  receivedQuantity: number | null;
  receivedBy: string | null;
}

export interface PurchaseInput {
  materialId: number;
  quantity: number;
  requestedBy: string;
  requestedAt?: string;
  supplier?: string;
  expectedDelivery?: string;
  notes?: string;
}

export interface HistoryEvent {
  id: number;
  kind: HistoryKind;
  quantity: number | null;
  performedBy: string | null;
  collaborator: string | null;
  requester: string | null;
  location: string | null;
  note: string | null;
  createdAt: string;
  material?: MaterialRef;
}

// ---- Usuários e permissões ----
export type UserRole = "ADMIN" | "ESTOQUISTA" | "COLABORADOR";
export interface AppUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}
export interface SessionUser extends AppUser {
  permissions: string[];
}

// ---- Movimentações de saldo (entrada, saída e ajuste) ----
export type CreateMovementType = MovementType | "AJUSTE";

export interface MovementInput {
  materialId: number;
  type: CreateMovementType;
  quantity: number;
  note?: string;
  // Somente para AJUSTE: aumentar ou diminuir o saldo.
  direction?: "AUMENTAR" | "DIMINUIR";
}

export interface MovementFilters {
  materialId?: number;
  type?: MovementType;
  from?: string;
  to?: string;
  limit?: number;
}

export interface MovementsByPeriod {
  days: number;
  totalEntradas: number;
  totalSaidas: number;
  series: { date: string; entradas: number; saidas: number }[];
}
