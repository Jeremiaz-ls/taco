// Administração de usuários (somente perfil Administrador; o backend também exige).
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { Field, errorFor } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { ApiError, errorMessage, type FieldError } from "@/services/api";
import { createUser, deleteUser, listUsers, updateUser } from "@/services/authService";
import type { UserRole } from "@/types";
import { formatDateTime } from "@/utils/format";

const ROLE_LABEL: Record<UserRole, string> = { ADMIN: "Administrador", ESTOQUISTA: "Responsável pelo estoque", COLABORADOR: "Colaborador" };

export function UsersPage() {
  const { user: me } = useAuth();
  const users = useAsync(listUsers, []);
  const items = users.data?.data ?? [];
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "COLABORADOR" as UserRole });
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [formError, setFormError] = useState<string>();
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string }>();
  const err = (k: string) => errorFor(errors, k);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(undefined);
    try {
      await createUser(form);
      setForm({ name: "", email: "", password: "", role: "COLABORADOR" });
      setErrors([]); setShowForm(false);
      setMessage({ tone: "success", text: "Usuário criado." });
      users.reload();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      setFormError(errorMessage(error));
    }
  }

  async function act(run: () => Promise<unknown>, okText: string) {
    setMessage(undefined);
    try { await run(); setMessage({ tone: "success", text: okText }); users.reload(); }
    catch (error) { setMessage({ tone: "danger", text: errorMessage(error) }); }
  }

  return (
    <>
      <PageHeader title="Usuários" description="Cadastre, bloqueie e remova o acesso de pessoas ao sistema."
        action={<Button onClick={() => setShowForm((s) => !s)} aria-expanded={showForm}><Plus /> Novo usuário</Button>} />
      {message && <div className="mb-4"><Notice tone={message.tone}>{message.text}</Notice></div>}
      {showForm && (
        <Card className="mb-4"><CardContent>
          <form onSubmit={onCreate} className="grid gap-4 pt-6 sm:grid-cols-2">
            {formError && <div className="sm:col-span-2"><Notice tone="danger">{formError}</Notice></div>}
            <Field id="u-name" label="Nome" error={err("name")}><Input id="u-name" required maxLength={120} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} /></Field>
            <Field id="u-email" label="E-mail" error={err("email")}><Input id="u-email" type="email" required value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} /></Field>
            <Field id="u-pass" label="Senha inicial" error={err("password")} hint="Mínimo de 8 caracteres."><Input id="u-pass" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} /></Field>
            <Field id="u-role" label="Perfil" error={err("role")}><Select id="u-role" value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as UserRole }))}>{Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <div className="flex gap-2 sm:col-span-2"><Button type="submit">Criar usuário</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button></div>
          </form>
        </CardContent></Card>
      )}
      <Card>
        {users.loading && !users.data ? <LoadingState label="Carregando usuários..." />
          : users.error ? <ErrorState message={users.error} onRetry={users.reload} />
          : items.length === 0 ? <EmptyState title="Nenhum usuário" />
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <caption className="sr-only">Usuários do sistema</caption>
                <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>{["Nome", "E-mail", "Perfil", "Situação", "Último acesso", "Ações"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((u) => (
                    <tr key={u.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">{u.name}{u.id === me?.id && <Badge className="ml-2" variant="info">Você</Badge>}</td>
                      <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                      <td className="px-4 py-3">
                        <Select aria-label={`Perfil de ${u.name}`} className="h-8 w-auto text-xs" value={u.role} disabled={u.id === me?.id}
                          onChange={(e) => void act(() => updateUser(u.id, { role: e.target.value as UserRole }), "Perfil atualizado.")}>
                          {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </Select>
                      </td>
                      <td className="px-4 py-3">{u.active ? <Badge variant="success">Ativo</Badge> : <Badge variant="danger">Bloqueado</Badge>}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Nunca"}</td>
                      <td className="px-4 py-3">
                        {u.id !== me?.id && (
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => void act(() => updateUser(u.id, { active: !u.active }), u.active ? "Usuário bloqueado." : "Usuário desbloqueado.")}>{u.active ? "Bloquear" : "Desbloquear"}</Button>
                            <Button size="sm" variant="outline" onClick={() => { const p = window.prompt(`Nova senha para ${u.name} (mínimo 8 caracteres):`); if (p) void act(() => updateUser(u.id, { password: p }), "Senha redefinida."); }}>Redefinir senha</Button>
                            <Button size="sm" variant="outline" onClick={() => { if (window.confirm(`Excluir ${u.name}? O histórico de operações dele é mantido.`)) void act(() => deleteUser(u.id), "Usuário excluído."); }}>Excluir</Button>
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
