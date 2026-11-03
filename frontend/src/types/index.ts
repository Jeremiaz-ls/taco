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
