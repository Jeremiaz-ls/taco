// AI-IMPLEMENTED (histórico) / TEAM-TO-IMPLEMENT (registro de entradas e saídas)
import { ArrowDownToLine, ArrowUpFromLine, Plus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAsync } from "@/hooks/useAsync";
import { listMovements } from "@/services/dashboardService";
import { formatDateTime, formatQuantity } from "@/utils/format";

export function MovementsPage() {
  const movements = useAsync(() => listMovements(100), []);
  const items = movements.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Movimentações"
        description="Histórico de entradas e saídas registradas no estoque."
        action={
          // TEAM-TO-IMPLEMENT (TACO-006)
          // Desabilitado até que a API de registro (POST /api/movements) esteja implementada e
          // testada. Ao concluir: abrir um formulário (material, tipo, quantidade, observação),
          // chamar a API, tratar erros como "saldo insuficiente" e recarregar o histórico (movements.reload).
          <Button disabled title="O registro de movimentações ainda não está disponível">
            <Plus /> Registrar movimentação
          </Button>
        }
      />

      <div className="mb-4">
        <Notice>O registro de novas entradas e saídas ainda não está disponível. O histórico abaixo mostra apenas o que já foi gravado no banco.</Notice>
      </div>

      <Card>
        {movements.loading && !movements.data ? (
          <LoadingState label="Carregando histórico..." />
        ) : movements.error ? (
          <ErrorState message={movements.error} onRetry={movements.reload} />
        ) : items.length === 0 ? (
          <EmptyState title="Nenhuma movimentação registrada" description="As entradas e saídas aparecerão aqui." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Histórico de movimentações de estoque</caption>
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Data</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Material</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Tipo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Quantidade</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((movement) => (
                  <tr key={movement.id} className="hover:bg-muted/40">
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(movement.createdAt)}</td>
                    <td className="px-4 py-3 font-medium">{movement.material?.name}</td>
                    <td className="px-4 py-3">
                      {movement.type === "ENTRADA" ? (
                        <Badge variant="success"><ArrowDownToLine className="size-3.5" aria-hidden="true" /> Entrada</Badge>
                      ) : (
                        <Badge variant="warning"><ArrowUpFromLine className="size-3.5" aria-hidden="true" /> Saída</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{movement.material ? formatQuantity(movement.quantity, movement.material.unit) : movement.quantity}</td>
                    <td className="px-4 py-3 text-muted-foreground">{movement.note ?? "—"}</td>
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
