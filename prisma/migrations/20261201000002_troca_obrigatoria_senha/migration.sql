-- Troca obrigatória de senha no primeiro acesso (ou após redefinição por um administrador).
-- Usuários existentes continuam como estão (false): nenhum é forçado a trocar a senha agora.
ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
