// AI-IMPLEMENTED
// Indicadores, gráfico por categoria e gráfico de entradas/saídas por período — tudo calculado pela API a partir do banco.
import { AlertTriangle, Layers, Package, PackageX } from "lucide-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { StockStatusBadge } from "@/components/StockStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { getDashboardSummary, getMovementsByPeriod } from "@/services/dashboardService";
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


function DataTable({ summary, caption, headers, rows }: { summary: string; caption: string; headers: string[]; rows: string[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{summary}</summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-border">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>{headers.map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) => (index === 0 ? <th key={index} scope="row" className="px-3 py-2 font-medium">{cell}</th> : <td key={index} className="px-3 py-2 tabular-nums">{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function MovementsChart() {
  const [days, setDays] = useState(30);
  const period = useAsync(() => getMovementsByPeriod(days), [days]);
  const data = period.data?.data;
  const hasMovements = Boolean(data && (data.totalEntradas > 0 || data.totalSaidas > 0));

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle>Entradas e saídas por período</CardTitle>
          <CardDescription>Quantidade movimentada por dia.</CardDescription>
        </div>
        <Select aria-label="Período do gráfico" className="w-36" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Últimos 7 dias</option>
          <option value={30}>Últimos 30 dias</option>
          <option value={90}>Últimos 90 dias</option>
        </Select>
      </CardHeader>
      <CardContent>
        {period.loading && !data ? (
          <LoadingState label="Carregando gráfico..." />
        ) : period.error || !data ? (
          <ErrorState message={period.error ?? "Resposta inesperada da API."} onRetry={period.reload} />
        ) : !hasMovements ? (
          <EmptyState title="Sem movimentações no período" description="Registre entradas e saídas para acompanhar a evolução aqui." />
        ) : (
          <>
            <p className="mb-2 text-sm text-muted-foreground">
              Total no período: <strong className="text-foreground">{data.totalEntradas.toLocaleString("pt-BR")}</strong> em entradas e{" "}
              <strong className="text-foreground">{data.totalSaidas.toLocaleString("pt-BR")}</strong> em saídas.
            </p>
            <div role="img" aria-label={`Gráfico de barras de entradas e saídas dos últimos ${data.days} dias. Total de ${data.totalEntradas} em entradas e ${data.totalSaidas} em saídas. Os dados diários estão na tabela abaixo.`} style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.series} margin={{ left: -12, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} minTickGap={16} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip labelFormatter={(label) => shortDate(String(label))} cursor={{ fill: "var(--accent)" }} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--foreground)" }} />
                  <Legend />
                  <Bar dataKey="entradas" name="Entradas" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="saidas" name="Saídas" fill="var(--chart-exit)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <DataTable
              summary="Ver os dados do gráfico em tabela"
              caption="Entradas e saídas por dia"
              headers={["Dia", "Entradas", "Saídas"]}
              rows={data.series.filter((d) => d.entradas > 0 || d.saidas > 0).map((d) => [shortDate(d.date), String(d.entradas), String(d.saidas)])}
            />
          </>
        )}
      </CardContent>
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
                  <>
                  <div
                    role="img"
                    aria-label={`Gráfico de barras com materiais por categoria: ${data.materialsByCategory.map((c) => `${c.category}, ${c.total}`).join("; ")}`}
                    style={{ height: Math.max(220, data.materialsByCategory.length * 44 + 30) }}
                  >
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
                  <DataTable
                    summary="Ver os dados do gráfico em tabela"
                    caption="Materiais por categoria"
                    headers={["Categoria", "Materiais"]}
                    rows={data.materialsByCategory.map((c) => [c.category, String(c.total)])}
                  />
                  </>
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

            <MovementsChart />
          </div>
        </div>
      )}
    </>
  );
}
