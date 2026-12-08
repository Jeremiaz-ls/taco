// Histórico geral do estoque (entradas, saídas, retiradas, solicitações, cancelamentos, compras e
// ajustes) com filtros, e registro de entradas, saídas e ajustes. As regras de saldo vivem na API
// (src/services/movementService.js); aqui só se coleta e se mostra.
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { MaterialSelect } from "@/components/MaterialSelect";
import { MovementForm } from "@/components/MovementForm";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { useDebounced } from "@/hooks/useDebounced";
import { listMaterials } from "@/services/materialService";
import { createMovement } from "@/services/movementService";
import { listHistory } from "@/services/stockService";
import type { CreateMovementType, HistoryKind, MovementInput } from "@/types";
import { HISTORY_KIND_LABEL, formatDateTime, formatQuantity } from "@/utils/format";

const KIND_VARIANT: Record<HistoryKind, "success" | "warning" | "info" | "danger" | "neutral"> = {
  ENTRADA: "success", RECEBIMENTO_COMPRA: "success", SAIDA: "warning", RETIRADA_IMEDIATA: "warning", CONFIRMACAO_RETIRADA: "warning",
  SOLICITACAO: "info", COMPRA_SOLICITADA: "info", COMPRA_STATUS: "neutral", CANCELAMENTO: "danger", AJUSTE: "neutral",
};

export function MovementsPage() {
  const { can } = useAuth();
  const [searchParams] = useSearchParams();
  const preselected = Number(searchParams.get("material")) || undefined;

  const allowedTypes = (["ENTRADA", "SAIDA", "AJUSTE"] as CreateMovementType[]).filter((t) =>
    can(t === "ENTRADA" ? "stock:entry" : t === "SAIDA" ? "stock:exit" : "stock:adjust"),
  );
  const canRegister = allowedTypes.length > 0;

  const [formOpen, setFormOpen] = useState(Boolean(preselected) && canRegister);
  const [notice, setNotice] = useState<string>();
  const [f, setF] = useState({ kind: "", materialId: "", performedBy: "", collaborator: "", from: "", to: "" });
  const performedBy = useDebounced(f.performedBy);
  const collaborator = useDebounced(f.collaborator);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const rangeInvalid = Boolean(f.from && f.to && f.from > f.to);
  const hasFilters = Object.values(f).some(Boolean);
  const materials = useAsync(() => listMaterials({ sortBy: "name", order: "asc" }), []);
  const history = useAsync(
    () => (rangeInvalid ? Promise.resolve({ data: [], total: 0 }) : listHistory({ ...f, performedBy, collaborator })),
    [f.kind, f.materialId, performedBy, collaborator, f.from, f.to],
  );
  const items = history.data?.data ?? [];

  async function handleSubmit(input: MovementInput) {
    const { data, material } = await createMovement(input);
    const verb = input.type === "AJUSTE" ? "Ajuste" : data.type === "ENTRADA" ? "Entrada" : "Saída";
    setNotice(`${verb} de ${formatQuantity(data.quantity, material.unit)} registrada em “${material.name}”. Novo saldo: ${formatQuantity(material.currentQuantity, material.unit)}.`);
    setFormOpen(false);
    materials.reload();
    history.reload();
  }

  return (
    <>
      <PageHeader
        title="Histórico de movimentações"
        description="Registro permanente de entradas, saídas, retiradas, solicitações, cancelamentos, compras e ajustes."
        action={canRegister && !formOpen ? <Button onClick={() => { setNotice(undefined); setFormOpen(true); }}><Plus /> Registrar movimentação</Button> : undefined}
      />
      {notice && <div className="mb-4"><Notice tone="success">{notice}</Notice></div>}

      {formOpen && canRegister && (
        <Card className="mb-6">
          <h2 className="px-5 pt-5 text-base font-semibold">Nova movimentação</h2>
          {materials.loading && !materials.data ? (
            <LoadingState label="Carregando materiais..." />
          ) : materials.error ? (
            <ErrorState message={materials.error} onRetry={materials.reload} />
          ) : (materials.data?.data.length ?? 0) === 0 ? (
            <EmptyState title="Nenhum material cadastrado" description="Cadastre um material antes de registrar movimentações." />
          ) : (
            <MovementForm materials={materials.data?.data ?? []} allowedTypes={allowedTypes} initialMaterialId={preselected} onSubmit={handleSubmit} onCancel={() => setFormOpen(false)} />
          )}
        </Card>
      )}

      <Card>
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="grid gap-1.5"><Label htmlFor="h-kind">Tipo de movimentação</Label>
            <Select id="h-kind" value={f.kind} onChange={(e) => set("kind")(e.target.value)}><option value="">Todos</option>
              {Object.entries(HISTORY_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
          <div className="grid gap-1.5"><Label htmlFor="h-material">Material</Label><MaterialSelect id="h-material" mode="filter" value={f.materialId} onChange={set("materialId")} /></div>
          <div className="grid gap-1.5"><Label htmlFor="h-by">Responsável</Label><Input id="h-by" value={f.performedBy} onChange={(e) => set("performedBy")(e.target.value)} placeholder="Nome" /></div>
          <div className="grid gap-1.5"><Label htmlFor="h-collab">Colaborador</Label><Input id="h-collab" value={f.collaborator} onChange={(e) => set("collaborator")(e.target.value)} placeholder="Nome" /></div>
          <div className="grid gap-1.5"><Label htmlFor="h-from">De</Label><Input id="h-from" type="date" value={f.from} max={f.to || undefined} onChange={(e) => set("from")(e.target.value)} /></div>
          <div className="grid gap-1.5"><Label htmlFor="h-to">Até</Label><Input id="h-to" type="date" value={f.to} min={f.from || undefined} onChange={(e) => set("to")(e.target.value)} /></div>
          <div className="flex items-end"><Button variant="ghost" onClick={() => setF({ kind: "", materialId: "", performedBy: "", collaborator: "", from: "", to: "" })} disabled={!hasFilters}><X /> Limpar</Button></div>
        </div>
        {rangeInvalid && <p role="alert" className="border-b border-border bg-danger-bg px-4 py-2 text-sm text-danger-fg">A data final não pode ser anterior à data inicial.</p>}

        {history.loading && !history.data ? <LoadingState label="Carregando histórico..." />
          : history.error ? <ErrorState message={history.error} onRetry={history.reload} />
          : items.length === 0 ? <EmptyState title={hasFilters ? "Nenhuma movimentação encontrada" : "Nenhuma movimentação registrada"} description={hasFilters ? "Ajuste os filtros para ver outros registros." : "As movimentações aparecerão aqui."} />
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <caption className="sr-only">Histórico geral de movimentações do estoque</caption>
                <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>{["Data e hora", "Material", "Tipo", "Quantidade", "Responsável", "Colaborador", "Local", "Observações"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((e) => (
                    <tr key={e.id} className="align-top hover:bg-muted/40">
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(e.createdAt)}</td>
                      <td className="px-4 py-3 font-medium">{e.material?.name}</td>
                      <td className="px-4 py-3"><Badge variant={KIND_VARIANT[e.kind]}>{HISTORY_KIND_LABEL[e.kind]}</Badge></td>
                      <td className="px-4 py-3 tabular-nums">{e.quantity == null ? "—" : e.material ? formatQuantity(e.quantity, e.material.unit) : e.quantity}</td>
                      <td className="px-4 py-3">{e.performedBy ?? "—"}</td>
                      <td className="px-4 py-3">{e.collaborator ?? "—"}{e.requester && <div className="text-xs text-muted-foreground">Req.: {e.requester}</div>}</td>
                      <td className="px-4 py-3">{e.location ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{e.note ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>
      <p role="status" className="mt-3 text-sm text-muted-foreground">
        {!history.loading && !history.error && items.length > 0 && `${items.length} ${items.length === 1 ? "registro" : "registros"} (mais recentes primeiro, até 100)`}
      </p>
    </>
  );
}
