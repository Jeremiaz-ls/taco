// Acompanhamento de compras: cadastro, filtros, mudança de status e recebimento (entrada no estoque).
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Field, errorFor } from "@/components/Field";
import { MaterialSelect } from "@/components/MaterialSelect";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { PurchaseStatusBadge } from "@/components/StatusBadges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { ApiError, errorMessage, type FieldError } from "@/services/api";
import { changePurchaseStatus, createPurchase, listPurchases, receivePurchase } from "@/services/stockService";
import type { Purchase, PurchaseStatus } from "@/types";
import { formatDateOnly, formatQuantity } from "@/utils/format";

const NEXT: Partial<Record<PurchaseStatus, { status: PurchaseStatus; label: string }[]>> = {
  SOLICITADA: [{ status: "EM_ANDAMENTO", label: "Em andamento" }, { status: "AGUARDANDO_ENTREGA", label: "Aguardando entrega" }],
  EM_ANDAMENTO: [{ status: "AGUARDANDO_ENTREGA", label: "Aguardando entrega" }],
};
const emptyForm = { materialId: "", quantity: "", requestedBy: "", requestedAt: "", supplier: "", expectedDelivery: "", notes: "" };

export function PurchasesPage() {
  const [f, setF] = useState({ status: "", materialId: "", from: "", to: "" });
  const purchases = useAsync(() => listPurchases(f), [f.status, f.materialId, f.from, f.to]);
  const items = purchases.data?.data ?? [];
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [formError, setFormError] = useState<string>();
  const [busyId, setBusyId] = useState<number>();
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string }>();
  const err = (k: string) => errorFor(errors, k);
  const setField = (k: keyof typeof form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(undefined);
    const local: FieldError[] = [];
    const q = Number(form.quantity);
    if (!form.materialId) local.push({ field: "materialId", message: "Selecione o material." });
    if (!Number.isInteger(q) || q <= 0) local.push({ field: "quantity", message: "Informe uma quantidade inteira maior que zero." });
    if (!form.requestedBy.trim()) local.push({ field: "requestedBy", message: "Informe o responsável pela solicitação." });
    setErrors(local);
    if (local.length) return;
    try {
      await createPurchase({
        materialId: Number(form.materialId), quantity: q, requestedBy: form.requestedBy,
        requestedAt: form.requestedAt || undefined, supplier: form.supplier || undefined,
        expectedDelivery: form.expectedDelivery || undefined, notes: form.notes || undefined,
      });
      setForm(emptyForm); setShowForm(false); setErrors([]);
      setMessage({ tone: "success", text: "Compra registrada." });
      purchases.reload();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      setFormError(errorMessage(error));
    }
  }

  async function act(p: Purchase, run: () => Promise<unknown>, okText: string) {
    setBusyId(p.id);
    setMessage(undefined);
    try { await run(); setMessage({ tone: "success", text: okText }); purchases.reload(); }
    catch (error) { setMessage({ tone: "danger", text: errorMessage(error) }); }
    finally { setBusyId(undefined); }
  }

  function onReceive(p: Purchase) {
    const answer = window.prompt(`Quantidade recebida de "${p.material?.name}" (solicitado: ${p.quantity}):`, String(p.quantity));
    if (answer === null) return;
    const qty = Number(answer);
    if (!Number.isInteger(qty) || qty <= 0) { setMessage({ tone: "danger", text: "Informe uma quantidade inteira maior que zero." }); return; }
    void act(p, () => receivePurchase(p.id, qty), "Recebimento registrado e entrada feita no estoque.");
  }

  return (
    <>
      <PageHeader title="Compras" description="Acompanhe materiais solicitados para compra e ainda não recebidos."
        action={<Button onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}><Plus /> Nova compra</Button>} />
      {message && <div className="mb-4"><Notice tone={message.tone}>{message.text}</Notice></div>}

      {showForm && (
        <Card className="mb-4"><CardContent>
          <form onSubmit={onCreate} noValidate className="grid gap-4 pt-6 sm:grid-cols-2">
            {formError && <div className="sm:col-span-2"><Notice tone="danger">{formError}</Notice></div>}
            <Field id="p-material" label="Material" error={err("materialId")}><MaterialSelect id="p-material" value={form.materialId} onChange={setField("materialId")} invalid={!!err("materialId")} /></Field>
            <Field id="p-qty" label="Quantidade" error={err("quantity")}><Input id="p-qty" type="number" min={1} step={1} value={form.quantity} onChange={(e) => setField("quantity")(e.target.value)} aria-invalid={!!err("quantity") || undefined} /></Field>
            <Field id="p-by" label="Responsável pela solicitação" error={err("requestedBy")}><Input id="p-by" maxLength={120} value={form.requestedBy} onChange={(e) => setField("requestedBy")(e.target.value)} aria-invalid={!!err("requestedBy") || undefined} /></Field>
            <Field id="p-date" label="Data da solicitação" error={err("requestedAt")} hint="Em branco = hoje."><Input id="p-date" type="date" value={form.requestedAt} onChange={(e) => setField("requestedAt")(e.target.value)} /></Field>
            <Field id="p-sup" label="Fornecedor" error={err("supplier")} hint="Opcional."><Input id="p-sup" maxLength={120} value={form.supplier} onChange={(e) => setField("supplier")(e.target.value)} /></Field>
            <Field id="p-exp" label="Previsão de entrega" error={err("expectedDelivery")} hint="Opcional."><Input id="p-exp" type="date" value={form.expectedDelivery} onChange={(e) => setField("expectedDelivery")(e.target.value)} /></Field>
            <div className="sm:col-span-2"><Field id="p-notes" label="Observações" error={err("notes")}><Textarea id="p-notes" maxLength={500} value={form.notes} onChange={(e) => setField("notes")(e.target.value)} /></Field></div>
            <div className="flex gap-2 sm:col-span-2"><Button type="submit">Registrar compra</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button></div>
          </form>
        </CardContent></Card>
      )}

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5"><Label htmlFor="pf-status">Situação</Label>
          <Select id="pf-status" value={f.status} onChange={(e) => setF((p) => ({ ...p, status: e.target.value }))}>
            <option value="">Todas</option><option value="SOLICITADA">Solicitada</option><option value="EM_ANDAMENTO">Em andamento</option>
            <option value="AGUARDANDO_ENTREGA">Aguardando entrega</option><option value="RECEBIDA">Recebida</option><option value="CANCELADA">Cancelada</option>
          </Select></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="pf-material">Material</Label><MaterialSelect id="pf-material" mode="filter" value={f.materialId} onChange={(v) => setF((p) => ({ ...p, materialId: v }))} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="pf-from">Solicitadas a partir de</Label><Input id="pf-from" type="date" value={f.from} onChange={(e) => setF((p) => ({ ...p, from: e.target.value }))} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="pf-to">Solicitadas até</Label><Input id="pf-to" type="date" value={f.to} onChange={(e) => setF((p) => ({ ...p, to: e.target.value }))} /></div>
      </Card>

      <Card>
        {purchases.loading && !purchases.data ? <LoadingState label="Carregando compras..." />
          : purchases.error ? <ErrorState message={purchases.error} onRetry={purchases.reload} />
          : items.length === 0 ? <EmptyState title="Nenhuma compra encontrada" description="Registre uma compra ou ajuste os filtros." />
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <caption className="sr-only">Acompanhamento de compras</caption>
                <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>{["Material", "Quantidade", "Solicitada em", "Dias decorridos", "Previsão de entrega", "Situação", "Ações"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((p) => (
                    <tr key={p.id} className="align-top hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">{p.material?.name}<div className="text-xs font-normal text-muted-foreground">{p.supplier ?? "Fornecedor não informado"} · por {p.requestedBy}</div></td>
                      <td className="px-4 py-3 tabular-nums">{p.material ? formatQuantity(p.quantity, p.material.unit) : p.quantity}{p.receivedQuantity != null && <div className="text-xs text-muted-foreground">recebido: {p.receivedQuantity}</div>}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateOnly(p.requestedAt)}</td>
                      <td className="px-4 py-3 tabular-nums">{p.elapsedDays} {p.elapsedDays === 1 ? "dia" : "dias"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateOnly(p.expectedDelivery)}</td>
                      <td className="px-4 py-3"><PurchaseStatusBadge status={p.status} /></td>
                      <td className="px-4 py-3">
                        {p.status !== "RECEBIDA" && p.status !== "CANCELADA" && (
                          <div className="flex flex-wrap gap-2">
                            {(NEXT[p.status] ?? []).map((n) => <Button key={n.status} size="sm" variant="outline" disabled={busyId === p.id} onClick={() => act(p, () => changePurchaseStatus(p.id, n.status), "Situação atualizada.")}>{n.label}</Button>)}
                            <Button size="sm" disabled={busyId === p.id} onClick={() => onReceive(p)}>Registrar recebimento</Button>
                            <Button size="sm" variant="outline" disabled={busyId === p.id} onClick={() => { if (window.confirm("Cancelar esta compra?")) void act(p, () => changePurchaseStatus(p.id, "CANCELADA"), "Compra cancelada."); }}>Cancelar</Button>
                          </div>
                        )}
                      </td>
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
