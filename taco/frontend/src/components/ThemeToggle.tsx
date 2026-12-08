import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/theme/ThemeProvider";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <Button variant="outline" size="sm" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? "Ativar modo claro" : "Ativar modo escuro"}>
      {dark ? <Sun /> : <Moon />}
      <span className="hidden sm:inline">{dark ? "Modo claro" : "Modo escuro"}</span>
    </Button>
  );
}
