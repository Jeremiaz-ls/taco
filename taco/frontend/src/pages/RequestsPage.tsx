// Lista de solicitações e retiradas, com filtros e ações (confirmar entrega / cancelar).
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { MaterialSelect } from "@/components/MaterialSelect";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { RequestStatusBadge } from "@/components/StatusBadges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { useDebounced } from "@/hooks/useDebounced";
import { errorMessage } from "@/services/api";
import { cancelRequest, confirmRequest, listRequests } from "@/services/stockService";
import { formatDateOnly, formatDateTime, formatQuantity } from "@/utils/format";

export function RequestsPage() {
  const { can } = useAuth();
  const location = useLocation();
  const created = (location.state as { created?: string } | null)?.created;
  const [f, setF] = useState({ status: "", materialId: "", collaborator: "", location: "", from: "", to: "" });
  const collaborator = useDebounced(f.collaborator);
  const [busyId, setBusyId] = useState<number>();
  const [actionError, setActionError] = useState<string>();

  const requests = useAsync(() => listRequests({ ...f, collaborator }), [f.status, f.materialId, collaborator, f.location, f.from, f.to]);
  const items = requests.data?.data ?? [];
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function act(id: number, run: () => Promise<unknown>) {
    setBusyId(id);
    setActionError(undefined);
    try {
      await run();
      requests.reload();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusyId(undefined);
    }
  }

  return (
    <>
      <PageHeader
        title="Solicitações e retiradas"
        description="Acompanhe o que foi reservado e retirado do estoque."
        action={can("request:create") || can("withdrawal:create") ? <Button asChild><Link to="/solicitacoes/nova"><Plus /> Nova solicitação / retirada</Link></Button> : undefined}
      />
      {created && <div className="mb-4"><Notice tone="success">{created === "ANTECIPADA" ? "Solicitação registrada como pendente." : "Retirada registrada e saldo baixado."}</Notice></div>}
      {actionError && <div className="mb-4"><Notice tone="danger">{actionError}</Notice></div>}

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="f-status">Situação</Label>
          <Select id="f-status" value={f.status} onChange={(e) => set("status")(e.target.value)}>
            <option value="">Todas</option><option value="PENDENTE">Pendente</option><option value="CONCLUIDA">Concluída</option><option value="CANCELADA">Cancelada</option>
          </Select></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="f-material">Material</Label><MaterialSelect id="f-material" mode="filter" value={f.materialId} onChange={set("materialId")} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="f-collab">Colaborador</Label><Input id="f-collab" value={f.collaborator} onChange={(e) => set("collaborator")(e.target.value)} placeholder="Nome" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="f-loc">Local</Label>
          <Select id="f-loc" value={f.location} onChange={(e) => set("location")(e.target.value)}>
            <option value="">Todos</option><option value="PATRIMONIAL">Patrimonial</option><option value="PCM">PCM</option><option value="OUTROS">Outros</option>
          </Select></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="f-from">Solicitadas a partir de</Label><Input id="f-from" type="date" value={f.from} onChange={(e) => set("from")(e.target.value)} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="f-to">Solicitadas até</Label><Input id="f-to" type="date" value={f.to} onChange={(e) => set("to")(e.target.value)} /></div>
      </Card>

      <Card>
        {requests.loading && !requests.data ? <LoadingState label="Carregando solicitações..." />
          : requests.error ? <ErrorState message={requests.error} onRetry={requests.reload} />
          : items.length === 0 ? <EmptyState title="Nenhuma solicitação encontrada" description="Ajuste os filtros ou registre uma nova solicitação." />
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm">
                <caption className="sr-only">Solicitações e retiradas de materiais</caption>
                <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>{["Material", "Quantidade", "Colaborador / requisitante", "Local", "Solicitada em", "Prevista", "Situação", "Ações"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((r) => (
                    <tr key={r.id} className="align-top hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">{r.material?.name}{r.mode === "IMEDIATA" && <Badge className="ml-2">Imediata</Badge>}</td>
                      <td className="px-4 py-3 tabular-nums">{r.material ? formatQuantity(r.quantity, r.material.unit) : r.quantity}</td>
                      <td className="px-4 py-3">{r.collaborator}<div className="text-xs text-muted-foreground">Req.: {r.requester}</div></td>
                      <td className="px-4 py-3">{r.locationLabel}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(r.requestedAt)}<div className="text-xs">por {r.createdByName ?? "—"}</div></td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateOnly(r.expectedDate)}</td>
                      <td className="px-4 py-3"><RequestStatusBadge status={r.status} />
                        {r.status === "CONCLUIDA" && <div className="mt-1 text-xs text-muted-foreground">{r.withdrawnAt && formatDateTime(r.withdrawnAt)} · {r.confirmedByName ?? "—"}</div>}
                        {r.status === "CANCELADA" && <div className="mt-1 text-xs text-muted-foreground">{r.cancelReason ?? "Sem motivo"}</div>}</td>
                      <td className="px-4 py-3">
                        {r.status === "PENDENTE" && (can("request:confirm") || can("request:cancel")) && (
                          <div className="flex gap-2">
                            {can("request:confirm") && <Button size="sm" disabled={busyId === r.id} onClick={() => act(r.id, () => confirmRequest(r.id))}>Confirmar entrega</Button>}
                            {can("request:cancel") && <Button size="sm" variant="outline" disabled={busyId === r.id}
                              onClick={() => { const reason = window.prompt("Motivo do cancelamento (opcional):"); if (reason !== null) void act(r.id, () => cancelRequest(r.id, reason || undefined)); }}>Cancelar</Button>}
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
