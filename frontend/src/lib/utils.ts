// AI-IMPLEMENTED
// Helper padrão do shadcn/ui: junta classes CSS resolvendo conflitos do Tailwind.
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
