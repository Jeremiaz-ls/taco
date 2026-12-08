import { Badge } from "@/components/ui/badge";
import type { PurchaseStatus, RequestStatus } from "@/types";
import { PURCHASE_STATUS_LABEL, REQUEST_STATUS_LABEL } from "@/utils/format";

const REQ = { PENDENTE: "warning", CONCLUIDA: "success", CANCELADA: "neutral" } as const;
const PUR = { SOLICITADA: "info", EM_ANDAMENTO: "info", AGUARDANDO_ENTREGA: "warning", RECEBIDA: "success", CANCELADA: "neutral" } as const;

export const RequestStatusBadge = ({ status }: { status: RequestStatus }) => <Badge variant={REQ[status]}>{REQUEST_STATUS_LABEL[status]}</Badge>;
export const PurchaseStatusBadge = ({ status }: { status: PurchaseStatus }) => <Badge variant={PUR[status]}>{PURCHASE_STATUS_LABEL[status]}</Badge>;
