// Troca de senha. Obrigatória no primeiro acesso (senha provisória): enquanto não for feita, o
// backend recusa todas as outras operações; esta tela é a única liberada (além de sair).
import { KeyRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { Field, errorFor } from "@/components/Field";
import { Notice } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, errorMessage, type FieldError } from "@/services/api";
import { changePassword } from "@/services/authService";

export function ChangePasswordPage() {
  const { user, logout, passwordChanged } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  const forced = user.mustChangePassword;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(undefined);
    const local: FieldError[] = [];
    if (next.length < 10 || !/[A-Za-zÀ-ÿ]/.test(next) || !/\d/.test(next)) local.push({ field: "newPassword", message: "Use 10 ou mais caracteres, com ao menos uma letra e um número." });
    if (next !== confirm) local.push({ field: "confirm", message: "A confirmação não é igual à nova senha." });
    setErrors(local);
    if (local.length) return;
    setSubmitting(true);
    try {
      await changePassword(current, next);
      passwordChanged();
      navigate("/", { replace: true });
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4">
      <Card className="w-full">
        <CardContent>
          <div className="mb-4 mt-6 flex items-center gap-3">
            <KeyRound className="size-6 text-primary" aria-hidden="true" />
            <div>
              <h1 className="text-lg font-bold leading-tight">{forced ? "Defina uma nova senha" : "Alterar senha"}</h1>
              {forced && <p className="text-xs text-muted-foreground">A senha atual é provisória. Escolha uma nova para continuar.</p>}
            </div>
          </div>
          <form onSubmit={onSubmit} className="grid gap-4" noValidate>
            {formError && <Notice tone="danger">{formError}</Notice>}
            <Field id="cp-current" label="Senha atual" error={errorFor(errors, "currentPassword")}>
              <Input id="cp-current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
            <Field id="cp-new" label="Nova senha" hint="10 ou mais caracteres, com letras e números." error={errorFor(errors, "newPassword")}>
              <Input id="cp-new" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
            </Field>
            <Field id="cp-confirm" label="Confirmar nova senha" error={errorFor(errors, "confirm")}>
              <Input id="cp-confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={submitting}>{submitting ? "Salvando..." : "Salvar nova senha"}</Button>
              {forced ? <Button type="button" variant="outline" onClick={() => void logout()}>Sair</Button> : <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancelar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
