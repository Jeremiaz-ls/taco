// Histórico geral do estoque (somente leitura) + registro de entradas e ajustes.
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { Field, errorFor } from "@/components/Field";
import { MaterialSelect } from "@/components/MaterialSelect";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { useDebounced } from "@/hooks/useDebounced";
import { ApiError, errorMessage, type FieldError } from "@/services/api";
import { listHistory, registerAdjustment, registerEntry } from "@/services/stockService";
import type { HistoryKind } from "@/types";
import { HISTORY_KIND_LABEL, formatDateTime, formatQuantity } from "@/utils/format";

const KIND_VARIANT: Record<HistoryKind, "success" | "warning" | "info" | "danger" | "neutral"> = {
  ENTRADA: "success", RECEBIMENTO_COMPRA: "success", RETIRADA_IMEDIATA: "warning", CONFIRMACAO_RETIRADA: "warning",
  SOLICITACAO: "info", COMPRA_SOLICITADA: "info", COMPRA_STATUS: "neutral", CANCELAMENTO: "danger", AJUSTE: "neutral",
};

export function MovementsPage() {
  const { can } = useAuth();
  const [f, setF] = useState({ kind: "", materialId: "", performedBy: "", collaborator: "", from: "", to: "" });
  const performedBy = useDebounced(f.performedBy);
  const collaborator = useDebounced(f.collaborator);
  const history = useAsync(() => listHistory({ ...f, performedBy, collaborator }), [f.kind, f.materialId, performedBy, collaborator, f.from, f.to]);
  const items = history.data?.data ?? [];
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ type: "ENTRADA", direction: "AUMENTAR", materialId: "", quantity: "", note: "" });
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const err = (k: string) => errorFor(errors, k);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(undefined); setSaved(false);
    const local: FieldError[] = [];
    const q = Number(form.quantity);
    if (!form.materialId) local.push({ field: "materialId", message: "Selecione o material." });
    if (!Number.isInteger(q) || q <= 0) local.push({ field: "quantity", message: "Informe uma quantidade inteira maior que zero." });
    if (form.type === "AJUSTE" && !form.note.trim()) local.push({ field: "note", message: "Informe o motivo do ajuste." });
    setErrors(local);
    if (local.length) return;
    try {
      const materialId = Number(form.materialId);
      if (form.type === "ENTRADA") await registerEntry({ materialId, quantity: q, note: form.note || undefined });
      else await registerAdjustment({ materialId, quantity: q, direction: form.direction as "AUMENTAR" | "DIMINUIR", note: form.note });
      setForm({ type: "ENTRADA", direction: "AUMENTAR", materialId: "", quantity: "", note: "" });
      setSaved(true); setShowForm(false);
      history.reload();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      setFormError(errorMessage(error));
    }
  }

  return (
    <>
      <PageHeader title="Histórico de movimentações" description="Registro permanente de entradas, retiradas, solicitações, cancelamentos, compras e ajustes."
        action={can("stock:entry") ? <Button onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}><Plus /> Registrar entrada / ajuste</Button> : undefined} />
      {saved && <div className="mb-4"><Notice tone="success">Movimentação registrada.</Notice></div>}

      {showForm && (
        <Card className="mb-4"><CardContent>
          <form onSubmit={onSubmit} noValidate className="grid gap-4 pt-6 sm:grid-cols-2">
            {formError && <div className="sm:col-span-2"><Notice tone="danger">{formError}</Notice></div>}
            <Field id="m-type" label="Tipo"><Select id="m-type" value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}><option value="ENTRADA">Entrada de materiais</option>{can("stock:adjust") && <option value="AJUSTE">Ajuste de estoque</option>}</Select></Field>
            {form.type === "AJUSTE" && <Field id="m-dir" label="Ajuste"><Select id="m-dir" value={form.direction} onChange={(e) => setForm((p) => ({ ...p, direction: e.target.value }))}><option value="AUMENTAR">Aumentar saldo</option><option value="DIMINUIR">Diminuir saldo</option></Select></Field>}
            <Field id="m-material" label="Material" error={err("materialId")}><MaterialSelect id="m-material" value={form.materialId} onChange={(v) => setForm((p) => ({ ...p, materialId: v }))} invalid={!!err("materialId")} /></Field>
            <Field id="m-qty" label="Quantidade" error={err("quantity")}><Input id="m-qty" type="number" min={1} step={1} value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} aria-invalid={!!err("quantity") || undefined} /></Field>
            <div className="sm:col-span-2"><Field id="m-note" label={form.type === "AJUSTE" ? "Motivo do ajuste" : "Observação"} error={err("note")}><Input id="m-note" maxLength={300} value={form.note} onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))} aria-invalid={!!err("note") || undefined} /></Field></div>
            <div className="flex gap-2 sm:col-span-2"><Button type="submit">Registrar</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button></div>
          </form>
        </CardContent></Card>
      )}

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="h-kind">Tipo de movimentação</Label>
          <Select id="h-kind" value={f.kind} onChange={(e) => set("kind")(e.target.value)}><option value="">Todos</option>
            {Object.entries(HISTORY_KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="h-material">Material</Label><MaterialSelect id="h-material" mode="filter" value={f.materialId} onChange={set("materialId")} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="h-by">Responsável</Label><Input id="h-by" value={f.performedBy} onChange={(e) => set("performedBy")(e.target.value)} placeholder="Nome" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="h-collab">Colaborador</Label><Input id="h-collab" value={f.collaborator} onChange={(e) => set("collaborator")(e.target.value)} placeholder="Nome" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="h-from">De</Label><Input id="h-from" type="date" value={f.from} onChange={(e) => set("from")(e.target.value)} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="h-to">Até</Label><Input id="h-to" type="date" value={f.to} onChange={(e) => set("to")(e.target.value)} /></div>
      </Card>

      <Card>
        {history.loading && !history.data ? <LoadingState label="Carregando histórico..." />
          : history.error ? <ErrorState message={history.error} onRetry={history.reload} />
          : items.length === 0 ? <EmptyState title="Nenhuma movimentação encontrada" description="Ajuste os filtros ou registre uma movimentação." />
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
    </>
  );
}
