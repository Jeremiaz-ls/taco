// AI-IMPLEMENTED
// Selo de situação do estoque. O status vem calculado pela API (backend/src/services/stockStatus.js).
import { AlertTriangle, CheckCircle2, PackageX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { StockStatus } from "@/types";

const CONFIG = {
  OK: { label: "Normal", variant: "success", Icon: CheckCircle2 },
  LOW: { label: "Estoque baixo", variant: "warning", Icon: AlertTriangle },
  OUT: { label: "Sem estoque", variant: "danger", Icon: PackageX },
} as const;

export function StockStatusBadge({ status }: { status: StockStatus }) {
  const { label, variant, Icon } = CONFIG[status];
  return (
    <Badge variant={variant}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </Badge>
  );
}
