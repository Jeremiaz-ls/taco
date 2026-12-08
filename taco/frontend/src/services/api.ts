// AI-IMPLEMENTED
// Único ponto do frontend que chama fetch(). Todas as telas passam por aqui,
// então erros de rede e de validação são tratados de forma uniforme.
const BASE_URL = import.meta.env.VITE_API_URL ?? "/api";

export interface FieldError {
  field: string;
  message: string;
}

// Token de sessão (guardado no navegador; expira no servidor — ver SESSION_TTL_HOURS).
const TOKEN_KEY = "taco-token";
export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (token: string | null) => {
  try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); } catch { /* ignora */ }
};
// Registrado pelo AuthProvider: chamado quando a API responde 401 (sessão expirada/encerrada).
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: (() => void) | null) => { onUnauthorized = handler; };

// Registrado pelo AuthProvider: chamado quando o backend exige a troca da senha provisória.
let onPasswordChangeRequired: (() => void) | null = null;
export const setPasswordChangeHandler = (handler: (() => void) | null) => { onPasswordChangeRequired = handler; };

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldError[];
  code?: string;

  constructor(message: string, status: number, fieldErrors: FieldError[] = [], code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...init?.headers },
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique se a API está em execução.", 0);
  }

  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/login")) onUnauthorized?.();
    if (response.status === 403 && body?.code === "PASSWORD_CHANGE_REQUIRED") onPasswordChangeRequired?.();
    // Erros do servidor (5xx) trazem um requestId: mostrá-lo permite achar a causa exata no log da API.
    const support = response.status >= 500 && body?.requestId ? ` (código de suporte: ${body.requestId})` : "";
    throw new ApiError(`${body?.message ?? "Ocorreu um erro inesperado."}${support}`, response.status, body?.errors ?? [], body?.code);
  }
  return body as T;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
}
