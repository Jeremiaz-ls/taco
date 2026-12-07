// AI-IMPLEMENTED
// Estrutura visual comum a todas as páginas: menu lateral (telas grandes), barra de
// navegação superior (celular) e cabeçalho. O conteúdo de cada rota entra no <Outlet />.
import { ArrowLeftRight, Boxes, ClipboardList, LayoutDashboard, LogOut, Package, ShoppingCart, Users } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

// "any": o item aparece se o usuário tiver ao menos uma destas permissões.
const NAV_ITEMS = [
  { to: "/", label: "Dashboard", Icon: LayoutDashboard, end: true, any: ["dashboard:read"] },
  { to: "/materiais", label: "Materiais", Icon: Package, end: false, any: ["materials:read"] },
  { to: "/solicitacoes", label: "Solicitações", Icon: ClipboardList, end: false, any: ["request:read:all", "request:read:own"] },
  { to: "/compras", label: "Compras", Icon: ShoppingCart, end: false, any: ["purchase:read"] },
  { to: "/movimentacoes", label: "Histórico", Icon: ArrowLeftRight, end: false, any: ["history:read"] },
  { to: "/usuarios", label: "Usuários", Icon: Users, end: false, any: ["user:manage"] },
];

function sectionTitle(pathname: string) {
  if (pathname === "/materiais/novo") return "Novo material";
  if (pathname === "/solicitacoes/nova") return "Nova solicitação / retirada";
  if (/^\/materiais\/\d+\/editar$/.test(pathname)) return "Editar material";
  if (pathname === "/trocar-senha") return "Alterar senha";
  return NAV_ITEMS.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))?.label ?? "Página não encontrada";
}

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Boxes className="size-5" aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <p className="text-base font-bold tracking-tight">TACO</p>
        <p className="text-xs text-muted-foreground">Estoque de TI</p>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();
  const { user, logout, can } = useAuth();
  const navItems = NAV_ITEMS.filter((item) => item.any.some(can));
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  const title = sectionTitle(pathname);

  // Acessibilidade: título da aba atualizado e foco movido para o conteúdo a cada troca de página
  // (leitores de tela anunciam a nova página).
  useEffect(() => {
    document.title = `${title} — TACO`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [pathname, title]);
  const today = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" }).format(new Date());

  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Pular para o conteúdo
      </a>

      <aside className="hidden w-64 shrink-0 flex-col gap-8 border-r border-border bg-card p-5 lg:flex">
        <Brand />
        <nav aria-label="Navegação principal" className="flex flex-col gap-1">
          {navItems.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-border bg-card px-4 py-3 lg:hidden">
          <Brand />
          <nav aria-label="Navegação principal (celular)" className="-mx-1 mt-3 flex gap-1 overflow-x-auto">
            {navItems.map(({ to, label, Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={(state) => cn(navClass(state), "shrink-0")}>
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <header className="flex items-center justify-between gap-4 border-b border-border bg-card/70 px-4 py-4 sm:px-8">
          <p className="text-sm font-semibold">{title}</p>
          <div className="flex items-center gap-4">
            <p className="hidden text-sm capitalize text-muted-foreground sm:block">{today}</p>
            <ThemeToggle />
            <Link to="/trocar-senha" className="hidden text-sm text-muted-foreground hover:text-foreground hover:underline md:inline" title="Alterar senha">{user?.name}</Link>
            <Button variant="outline" size="sm" onClick={() => void logout()} aria-label="Sair do sistema"><LogOut /> <span className="hidden sm:inline">Sair</span></Button>
          </div>
        </header>

        <main id="conteudo" ref={mainRef} tabIndex={-1} className="flex-1 px-4 py-6 outline-none sm:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
