// AI-IMPLEMENTED
// Formulário de material reutilizável. Valida no navegador (mesmas regras do backend, que
// continua sendo a validação oficial) e mostra erros devolvidos pela API em cada campo.
//
// TEAM-TO-IMPLEMENT (TACO-004)
// O modo "edit" já está previsto aqui (campos preenchidos e saldo bloqueado), mas NENHUMA
// página o utiliza ainda. Para concluir a edição: criar a página/rota de edição, carregar o
// material, chamar updateMaterial() e tratar sucesso e erro.
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { ApiError } from "@/services/api";
import type { Category, MaterialInput, UnitOfMeasure } from "@/types";
import { UNIT_OPTIONS } from "@/utils/format";

interface FormValues {
  name: string;
  categoryId: string;
  currentQuantity: string;
  minimumQuantity: string;
  unit: UnitOfMeasure;
  description: string;
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

interface MaterialFormProps {
  categories: Category[];
  mode?: "create" | "edit";
  initialValues?: Partial<MaterialInput>;
  onSubmit: (input: MaterialInput) => Promise<void>;
  onCancel: () => void;
}

function toNonNegativeInt(raw: string) {
  const text = raw.trim();
  if (text === "") return 0;
  const value = Number(text);
  return Number.isInteger(value) && value >= 0 && value <= 1_000_000 ? value : null;
}

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  if (name.length < 2 || name.length > 120) errors.name = "Informe um nome entre 2 e 120 caracteres.";
  if (!values.categoryId) errors.categoryId = "Selecione uma categoria.";
  if (toNonNegativeInt(values.currentQuantity) === null) errors.currentQuantity = "Informe um número inteiro maior ou igual a zero.";
  if (toNonNegativeInt(values.minimumQuantity) === null) errors.minimumQuantity = "Informe um número inteiro maior ou igual a zero.";
  if (values.description.trim().length > 500) errors.description = "A descrição pode ter no máximo 500 caracteres.";
  return errors;
}

export function MaterialForm({ categories, mode = "create", initialValues, onSubmit, onCancel }: MaterialFormProps) {
  const [values, setValues] = useState<FormValues>({
    name: initialValues?.name ?? "",
    categoryId: initialValues?.categoryId ? String(initialValues.categoryId) : "",
    currentQuantity: String(initialValues?.currentQuantity ?? 0),
    minimumQuantity: String(initialValues?.minimumQuantity ?? 0),
    unit: initialValues?.unit ?? "UNIDADE",
    description: initialValues?.description ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const setField = <K extends keyof FormValues>(field: K, value: FormValues[K]) =>
    setValues((previous) => ({ ...previous, [field]: value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(undefined);
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: values.name.trim(),
        categoryId: Number(values.categoryId),
        currentQuantity: toNonNegativeInt(values.currentQuantity) ?? 0,
        minimumQuantity: toNonNegativeInt(values.minimumQuantity) ?? 0,
        unit: values.unit,
        description: values.description.trim() || undefined,
      });
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        const serverErrors: FieldErrors = {};
        for (const item of error.fieldErrors) serverErrors[item.field as keyof FormValues] = item.message;
        setErrors(serverErrors);
      }
      setFormError(error instanceof Error ? error.message : "Não foi possível salvar o material.");
    } finally {
      setSubmitting(false);
    }
  }

  const fieldProps = (field: keyof FormValues) => ({
    id: field,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });
  const fieldError = (field: keyof FormValues) =>
    errors[field] ? (
      <p id={`${field}-error`} className="text-sm text-destructive">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      {formError && (
        <div role="alert" className="rounded-lg border border-danger-ring bg-danger-bg px-4 py-3 text-sm text-danger-fg">
          {formError}
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor="name">Nome do material *</Label>
        <Input {...fieldProps("name")} value={values.name} onChange={(e) => setField("name", e.target.value)} maxLength={120} placeholder="Ex.: Cabo HDMI 2 m" autoFocus />
        {fieldError("name")}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="categoryId">Categoria *</Label>
          <Select {...fieldProps("categoryId")} value={values.categoryId} onChange={(e) => setField("categoryId", e.target.value)}>
            <option value="">Selecione...</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          {fieldError("categoryId")}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="unit">Unidade de medida</Label>
          <Select {...fieldProps("unit")} value={values.unit} onChange={(e) => setField("unit", e.target.value as UnitOfMeasure)}>
            {UNIT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="currentQuantity">{mode === "create" ? "Quantidade inicial" : "Quantidade atual"}</Label>
          <Input {...fieldProps("currentQuantity")} type="number" min={0} step={1} inputMode="numeric" value={values.currentQuantity} onChange={(e) => setField("currentQuantity", e.target.value)} readOnly={mode === "edit"} />
          {mode === "edit" && <p className="text-sm text-muted-foreground">O saldo só muda por entradas e saídas.</p>}
          {fieldError("currentQuantity")}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="minimumQuantity">Quantidade mínima para alerta</Label>
          <Input {...fieldProps("minimumQuantity")} type="number" min={0} step={1} inputMode="numeric" value={values.minimumQuantity} onChange={(e) => setField("minimumQuantity", e.target.value)} />
          {fieldError("minimumQuantity")}
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="description">Descrição (opcional)</Label>
        <Textarea {...fieldProps("description")} value={values.description} onChange={(e) => setField("description", e.target.value)} maxLength={500} />
        {fieldError("description")}
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          {submitting ? "Salvando..." : mode === "create" ? "Cadastrar material" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
