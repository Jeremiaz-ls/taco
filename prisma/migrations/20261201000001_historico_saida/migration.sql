-- Consolidação: saída simples (POST /api/movements, tipo SAIDA) passa a gerar evento no histórico geral.
ALTER TYPE "HistoryKind" ADD VALUE IF NOT EXISTS 'SAIDA';
