// AI-IMPLEMENTED (indicadores e gráfico por categoria) / TEAM-TO-IMPLEMENT (gráfico de entradas e saídas)
import { AlertTriangle, Layers, Package, PackageX } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { StockStatusBadge } from "@/components/StockStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAsync } from "@/hooks/useAsync";
import { getDashboardSummary } from "@/services/dashboardService";
import { formatDateTime, formatQuantity } from "@/utils/format";

function StatCard({ label, value, Icon, tone }: { label: string; value: number; Icon: ComponentType<{ className?: string }>; tone: string }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <div className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tabular-nums">{value.toLocaleString("pt-BR")}</p>
      </div>
    </Card>
  );
}

function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const summary = useAsync(getDashboardSummary, []);
  const data = summary.data?.data;

  return (
    <>
      <PageHeader title="Dashboard" description="Visão geral do estoque de materiais de TI." />

      {summary.loading && !data ? (
        <Card><LoadingState label="Carregando indicadores..." /></Card>
      ) : summary.error || !data ? (
        <Card><ErrorState message={summary.error ?? "Resposta inesperada da API."} onRetry={summary.reload} /></Card>
      ) : (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Materiais cadastrados" value={data.totalMaterials} Icon={Package} tone="bg-accent text-accent-foreground" />
            <StatCard label="Estoque baixo" value={data.lowStock} Icon={AlertTriangle} tone="bg-warning-bg text-warning-fg" />
            <StatCard label="Sem estoque" value={data.outOfStock} Icon={PackageX} tone="bg-danger-bg text-danger-fg" />
            <StatCard label="Categorias em uso" value={data.materialsByCategory.length} Icon={Layers} tone="bg-success-bg text-success-fg" />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <Panel title="Materiais por categoria" description="Quantidade de itens cadastrados em cada categoria.">
                {data.materialsByCategory.length === 0 ? (
                  <EmptyState title="Sem dados para o gráfico" description="Cadastre materiais para ver a distribuição por categoria." />
                ) : (
                  // TODO-LEARNING (TACO-012): este gráfico não tem alternativa textual para leitores de
                  // tela. Pesquise como oferecer uma tabela equivalente ou um aria-label descritivo.
                  <div style={{ height: Math.max(220, data.materialsByCategory.length * 44 + 30) }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.materialsByCategory} layout="vertical" margin={{ left: 8, right: 16 }}>
                        <CartesianGrid horizontal={false} stroke="var(--border)" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                        <YAxis type="category" dataKey="category" width={140} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                        <Tooltip cursor={{ fill: "var(--accent)" }} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)" }} formatter={(value) => [value, "Materiais"]} />
                        <Bar dataKey="total" name="Materiais" fill="var(--primary)" radius={[0, 6, 6, 0]} barSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>
            </div>

            <div className="lg:col-span-2">
              <Panel title="Precisam de atenção" description="Itens zerados ou abaixo do mínimo.">
                {data.attentionItems.length === 0 ? (
                  <EmptyState title="Tudo em ordem" description="Nenhum item com estoque baixo ou zerado." />
                ) : (
                  <ul className="divide-y divide-border">
                    {data.attentionItems.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Saldo {formatQuantity(item.currentQuantity, item.unit)} · mínimo {item.minimumQuantity}
                          </p>
                        </div>
                        <StockStatusBadge status={item.stockStatus} />
                      </li>
                    ))}
                  </ul>
                )}
                <Link to="/materiais" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
                  Ver todos os materiais
                </Link>
              </Panel>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Movimentações recentes" description="As cinco últimas entradas e saídas.">
              {data.recentMovements.length === 0 ? (
                <EmptyState title="Nenhuma movimentação" description="As movimentações registradas aparecerão aqui." />
              ) : (
                <ul className="divide-y divide-border">
                  {data.recentMovements.map((movement) => (
                    <li key={movement.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{movement.material?.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(movement.createdAt)}</p>
                      </div>
                      <Badge variant={movement.type === "ENTRADA" ? "success" : "warning"}>
                        {movement.type === "ENTRADA" ? "+" : "−"}
                        {movement.quantity}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            {/* TEAM-TO-IMPLEMENT (TACO-008)
                Gráfico de entradas e saídas por período. Falta: criar o endpoint no backend
                (ex.: GET /api/dashboard/movements-by-period) agregando StockMovement por dia ou
                semana, criar a função no service do frontend e desenhar o gráfico com Recharts
                no lugar deste aviso. Não use dados fictícios. */}
            <Panel title="Entradas e saídas por período" description="Evolução das movimentações ao longo do tempo.">
              <EmptyState title="Gráfico ainda não disponível" description="Este indicador será exibido quando o histórico de movimentações estiver completo." />
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
