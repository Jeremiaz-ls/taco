// AI-IMPLEMENTED
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        title="Página não encontrada"
        description="O endereço acessado não existe neste sistema."
        action={
          <Button asChild size="sm">
            <Link to="/">Voltar ao dashboard</Link>
          </Button>
        }
      />
    </Card>
  );
}
