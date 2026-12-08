// Proteção do seed de demonstração. Teste puro (não usa banco): confere as regras de recusa.
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { assertSafeToSeed } = require("../prisma/seed-guard");

const LOCAL = "postgresql://taco:segredo@localhost:5432/taco?schema=public";

describe("assertSafeToSeed", () => {
  test("aceita desenvolvimento local", () => {
    assert.doesNotThrow(() => assertSafeToSeed({ NODE_ENV: "development", DATABASE_URL: LOCAL }));
    assert.doesNotThrow(() => assertSafeToSeed({ DATABASE_URL: LOCAL })); // NODE_ENV ausente
    assert.doesNotThrow(() => assertSafeToSeed({ NODE_ENV: "test", DATABASE_URL: LOCAL.replace("/taco?", "/taco_test?") }));
    assert.doesNotThrow(() => assertSafeToSeed({ DATABASE_URL: "postgresql://u:p@db:5432/taco" })); // serviço do Docker Compose
  });

  test("recusa NODE_ENV=production, em qualquer caixa", () => {
    for (const value of ["production", "PRODUCTION", "Production"]) {
      assert.throws(() => assertSafeToSeed({ NODE_ENV: value, DATABASE_URL: LOCAL }), /RECUSADO.*NODE_ENV=production/s);
    }
  });

  test("recusa banco com nome de produção", () => {
    for (const name of ["taco_prod", "taco_production", "prod", "TACO_PROD"]) {
      assert.throws(() => assertSafeToSeed({ DATABASE_URL: LOCAL.replace("/taco?", `/${name}?`) }), /indica produção/, name);
    }
  });

  test("recusa servidor remoto, a menos que SEED_ALLOW_REMOTE=true (que NÃO libera produção)", () => {
    const remote = "postgresql://u:p@db.exemplo.com:5432/taco_homolog";
    assert.throws(() => assertSafeToSeed({ DATABASE_URL: remote }), /não é local/);
    assert.doesNotThrow(() => assertSafeToSeed({ DATABASE_URL: remote, SEED_ALLOW_REMOTE: "true" }));
    assert.throws(() => assertSafeToSeed({ NODE_ENV: "production", DATABASE_URL: remote, SEED_ALLOW_REMOTE: "true" }), /production/);
    assert.throws(() => assertSafeToSeed({ DATABASE_URL: remote.replace("taco_homolog", "taco_prod"), SEED_ALLOW_REMOTE: "true" }), /indica produção/);
  });

  test("recusa DATABASE_URL ausente ou inválida e não vaza a senha na mensagem", () => {
    assert.throws(() => assertSafeToSeed({}), /DATABASE_URL/);
    assert.throws(() => assertSafeToSeed({ DATABASE_URL: "isso não é uma url" }), /DATABASE_URL/);
    try {
      assertSafeToSeed({ NODE_ENV: "production", DATABASE_URL: "postgresql://taco:SenhaMuitoSecreta@servidor.exemplo.com/taco_prod" });
      assert.fail("deveria recusar");
    } catch (error) {
      assert.ok(!error.message.includes("SenhaMuitoSecreta"));
    }
  });
});

describe("configuração do projeto", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.join(__dirname, "..");

  test("nenhum script de inicialização normal roda o seed fictício", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    for (const name of ["start", "dev", "postinstall", "db:deploy", "db:migrate", "db:up", "pretest", "test"]) {
      assert.ok(!/seed/.test(pkg.scripts[name] ?? ""), `o script "${name}" não deve rodar seed`);
    }
    assert.match(pkg.scripts["db:seed"], /seed\.dev\.js/);
  });

  test("o Docker Compose não roda seed e o Prisma aponta para o seed de desenvolvimento", () => {
    assert.ok(!/seed/i.test(fs.readFileSync(path.join(root, "docker-compose.yml"), "utf8")));
    assert.match(fs.readFileSync(path.join(root, "prisma.config.ts"), "utf8"), /seed\.dev\.js/);
  });

  test("seed.dev.js chama a proteção antes de acessar o banco", () => {
    const source = fs.readFileSync(path.join(root, "prisma", "seed.dev.js"), "utf8");
    assert.ok(source.indexOf("assertSafeToSeed()") > -1);
    assert.ok(source.indexOf("assertSafeToSeed()") < source.indexOf("new PrismaClient"));
  });
});
