#!/usr/bin/env node
// AI-IMPLEMENTED
// Inicia o TACO inteiro com UM comando:   node scripts/start.js
//
// O que ele faz, nesta ordem:
//   1) confere a versão do Node;
//   2) cria o arquivo .env (com uma senha gerada) se ele ainda não existir;
//   3) sobe o PostgreSQL no Docker e espera ficar pronto;
//   4) instala as dependências do backend e do frontend (só quando necessário);
//   5) aplica as migrations e carrega os dados de demonstração (o seed só roda com o banco vazio);
//   6) inicia a API e o frontend e abre o navegador.
//
// Usa SOMENTE recursos do próprio Node (não depende de "npm install" para começar).
// Opções:  --parar (desliga o container do banco)  |  --sem-navegador  |  --ajuda
// Variáveis: TACO_SKIP_DOCKER=1 usa um PostgreSQL que você já tenha (conforme DATABASE_URL do .env).
"use strict";

const { spawn, spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const FRONTEND = path.join(ROOT, "frontend");
const isWin = process.platform === "win32";
const args = process.argv.slice(2);
const SKIP_DOCKER = process.env.TACO_SKIP_DOCKER === "1";
const NO_BROWSER = args.includes("--sem-navegador") || process.env.TACO_NO_BROWSER === "1";
const TOTAL_STEPS = 6;

// ---------- saída no terminal ----------
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, text) => (color ? `\x1b[${code}m${text}\x1b[0m` : text);
const green = (t) => paint("32", t);
const red = (t) => paint("31", t);
const yellow = (t) => paint("33", t);
const cyan = (t) => paint("36", t);
const bold = (t) => paint("1", t);

const step = (n, title) => console.log(`\n${cyan(`[${n}/${TOTAL_STEPS}]`)} ${bold(title)}`);
const ok = (text) => console.log(`  ${green("OK")}  ${text}`);
const note = (text) => console.log(`      ${text}`);
const warn = (text) => console.log(`  ${yellow("AVISO")}  ${text}`);

function fail(title, hints = []) {
  console.error(`\n${red("ERRO")}  ${title}`);
  for (const hint of hints) console.error(`      - ${hint}`);
  console.error("");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- utilitários ----------
function readEnvFile(file) {
  const values = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return values;
}

function docker(dockerArgs, options = {}) {
  return spawnSync("docker", dockerArgs, { cwd: ROOT, encoding: "utf8", ...options });
}

// Localiza o Docker Desktop no Windows (instalação padrão, por usuário, ou a partir do docker.exe no PATH).
function findDockerDesktopExe() {
  const candidates = [
    path.join(process.env.ProgramFiles || "C:\\Program Files", "Docker", "Docker", "Docker Desktop.exe"),
    path.join(process.env.ProgramW6432 || "C:\\Program Files", "Docker", "Docker", "Docker Desktop.exe"),
    path.join(process.env.LOCALAPPDATA || "", "Programs", "Docker", "Docker", "Docker Desktop.exe"),
  ];
  const where = spawnSync("where", ["docker"], { encoding: "utf8" });
  if (where.status === 0) {
    for (const line of where.stdout.split(/\r?\n/).filter(Boolean)) {
      candidates.push(path.resolve(path.dirname(line.trim()), "..", "..", "Docker Desktop.exe"));
    }
  }
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

// Outra cópia do TACO (outra pasta) ou um banco antigo pode estar segurando a mesma porta do PostgreSQL.
// Nesse caso paramos esse container (SEM apagar nada: os dados ficam no volume dele e voltam quando
// aquela cópia for iniciada de novo). Containers que não são do TACO nunca são tocados.
function releasePortFromOtherTaco(port) {
  const ours = new Set(
    docker(["compose", "ps", "-a", "-q", "db"]).stdout.split(/\r?\n/).filter(Boolean).map((id) => id.slice(0, 12)),
  );
  const listing = docker(["ps", "--filter", `publish=${port}`, "--format", "{{.ID}}|{{.Names}}|{{.Image}}"]);
  for (const line of (listing.stdout || "").split(/\r?\n/).filter(Boolean)) {
    const [id, names, image] = line.split("|");
    if (ours.has(id.slice(0, 12))) continue;
    if (/taco/i.test(names) && /postgres/i.test(image)) {
      note(`Outra cópia do TACO (container "${names}") está usando a porta ${port}. Parando-a para liberar a porta; os dados dela ficam guardados.`);
      const stop = docker(["stop", id]);
      if (stop.status !== 0) fail(`Não foi possível parar o container "${names}".`, [`Pare-o manualmente:  docker stop ${names}`]);
    } else {
      fail(`A porta ${port} do banco está em uso pelo container "${names}" (${image}).`, [
        `Pare esse container (docker stop ${names}) ou mude POSTGRES_PORT e a porta dentro de DATABASE_URL no arquivo .env.`,
      ]);
    }
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port);
  });
}

async function waitForHttp(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return true;
    } catch {
      /* ainda subindo */
    }
    await sleep(500);
  }
  return false;
}

function needsInstall(dir) {
  const installed = path.join(dir, "node_modules", ".package-lock.json");
  const lock = path.join(dir, "package-lock.json");
  if (!fs.existsSync(installed)) return true;
  return fs.existsSync(lock) && fs.statSync(lock).mtimeMs > fs.statSync(installed).mtimeMs;
}

function npmInstall(dir, label) {
  note(`Instalando dependências do ${label} (pode levar alguns minutos na primeira vez)...`);
  const result = spawnSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: dir, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    fail(`Falha ao instalar as dependências do ${label}.`, [
      "Confira sua conexão com a internet e rode o comando de novo.",
      "Se aparecer erro de permissão, feche e abra o VS Code e tente novamente.",
    ]);
  }
}

// ---------- 1) ambiente ----------
function checkNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 12)) {
    fail(`Node.js ${process.versions.node} é antigo demais (necessário 22.12 ou superior; recomendado 22 a 24).`, [
      "Baixe a versão LTS em https://nodejs.org, instale, FECHE o VS Code, abra de novo e repita o comando.",
    ]);
  }
  if (major > 24) warn(`Você usa Node ${process.versions.node}; o projeto foi preparado para Node 22 a 24. Vamos tentar mesmo assim.`);
  ok(`Node.js ${process.versions.node}`);
}

// ---------- 2) .env ----------
function ensureEnv() {
  const envFile = path.join(ROOT, ".env");
  if (!fs.existsSync(envFile)) {
    const example = path.join(ROOT, ".env.example");
    if (!fs.existsSync(example)) fail("Arquivo .env.example não encontrado. Você está na pasta certa do projeto?");
    const password = crypto.randomBytes(12).toString("hex");
    // Senhas diferentes para o banco e para o administrador (letras e números: atendem à política de senha).
    const adminPassword = `Taco-${crypto.randomBytes(9).toString("hex")}`;
    fs.writeFileSync(
      envFile,
      fs.readFileSync(example, "utf8").replaceAll("troque_esta_senha", password).replaceAll("troque_a_senha_inicial_do_admin", adminPassword),
    );
    ok("Arquivo .env criado com senhas geradas automaticamente (ele não vai para o Git).");
  } else {
    ok("Arquivo .env já existe — mantido como está.");
  }
  const env = readEnvFile(envFile);
  if (!env.DATABASE_URL) fail("O .env não tem DATABASE_URL.", ["Apague o arquivo .env e rode o comando de novo para ele ser recriado."]);
  return env;
}

// ---------- 3) banco de dados ----------
async function ensureDocker(env) {
  if (SKIP_DOCKER) {
    warn("TACO_SKIP_DOCKER=1: usando o PostgreSQL indicado em DATABASE_URL (Docker ignorado).");
    return;
  }

  const version = docker(["--version"]);
  if (version.error || version.status !== 0) {
    fail("O Docker não foi encontrado neste computador.", [
      "Instale o Docker Desktop: https://www.docker.com/products/docker-desktop/",
      "Depois de instalar, REINICIE o computador (ou ao menos feche e abra o VS Code) e rode o comando de novo.",
    ]);
  }
  ok(version.stdout.trim());

  const info = docker(["info"]);
  if (info.status !== 0) {
    const reason = (info.stderr || info.stdout || "").trim().split(/\r?\n/).filter(Boolean).pop() || "sem detalhes";
    const exe = isWin ? findDockerDesktopExe() : undefined;
    if (exe) {
      note("O Docker Desktop está fechado. Abrindo-o agora...");
      spawn(exe, [], { detached: true, stdio: "ignore" }).unref();
    }
    note("O motor do Docker ainda não respondeu. Esperando até 3 minutos para ele terminar de iniciar...");
    note(`(mensagem do Docker: ${reason.slice(0, 220)})`);
    const deadline = Date.now() + 180_000;
    let ready = false;
    while (Date.now() < deadline) {
      if (docker(["info"]).status === 0) {
        ready = true;
        break;
      }
      process.stdout.write(".");
      await sleep(3000);
    }
    process.stdout.write("\n");
    if (!ready) {
      fail("O Docker está instalado, mas o motor dele não entrou em execução.", [
        `Mensagem do Docker: ${reason}`,
        "Abra o Docker Desktop e espere o canto inferior esquerdo ficar verde (\"Engine running\"). Se estiver parado/pausado, clique para iniciar/retomar.",
        "Se ele pedir para aceitar termos ou concluir a configuração inicial, faça isso primeiro.",
        "Se o erro citar WSL ou virtualização: abra o PowerShell como administrador e rode  wsl --update ; confirme também que a virtualização está ativada na BIOS.",
        "Quando o Docker Desktop estiver \"Engine running\", repita:  node scripts/start.js",
      ]);
    }
  }
  ok("Docker em execução");

  releasePortFromOtherTaco(env.POSTGRES_PORT || "5432");

  note("Subindo o PostgreSQL (na primeira vez ele baixa a imagem do banco; pode levar alguns minutos)...");
  const up = docker(["compose", "up", "-d"], { stdio: "inherit" });
  if (up.status !== 0) {
    fail("Não foi possível subir o banco com o Docker Compose.", [
      `Se a mensagem falou de porta em uso: outro programa (por exemplo um PostgreSQL instalado no Windows) usa a porta ${env.POSTGRES_PORT || 5432}. Feche-o, ou mude POSTGRES_PORT e a porta dentro de DATABASE_URL no arquivo .env.`,
      "Se falou de nome de container em uso: rode  docker compose down  nesta pasta (sem -v: os dados são mantidos) e repita.",
    ]);
  }

  note("Esperando o banco ficar pronto...");
  const containerId = docker(["compose", "ps", "-q", "db"]).stdout.trim().split(/\r?\n/)[0];
  if (!containerId) fail("O container do banco não foi encontrado depois de subir.", ["Veja com:  docker compose ps"]);
  const deadline = Date.now() + 90_000;
  let status = "";
  while (Date.now() < deadline) {
    status = docker(["inspect", "-f", "{{.State.Health.Status}}", containerId]).stdout.trim();
    if (status === "healthy") break;
    await sleep(1500);
  }
  if (status !== "healthy") {
    fail("O banco não ficou pronto em 90 segundos.", ["Veja o que aconteceu com:  docker compose logs db"]);
  }
  ok("PostgreSQL pronto");
}

// ---------- 5) migrations e seed ----------
let adminLogin = null; // preenchido só quando o administrador acabou de ser criado
function prepareDatabase() {
  const migrate = spawnSync("npx", ["prisma", "migrate", "deploy"], { cwd: ROOT, shell: true, encoding: "utf8" });
  if (migrate.status !== 0) {
    const output = `${migrate.stdout || ""}\n${migrate.stderr || ""}`;
    console.error(output.trim());
    const hints = ["Confira se o banco está no ar (docker compose ps deve mostrar o serviço db como healthy)."];
    if (/P1000|Authentication failed|autentica/i.test(output)) {
      hints.unshift(
        "A senha do .env é diferente da usada quando o banco foi criado pela primeira vez (ela fica guardada no volume do Docker).",
        "Se NÃO há dados importantes: rode  docker compose down -v  (APAGA os dados do banco) e repita o comando.",
        "Se há dados: coloque no .env a senha antiga (em POSTGRES_PASSWORD e em DATABASE_URL).",
      );
    }
    fail("Não foi possível aplicar as migrations no banco.", hints);
  }
  ok("Tabelas criadas/atualizadas (migrations aplicadas)");

  const seed = spawnSync("node", ["prisma/seed.dev.js"], { cwd: ROOT, encoding: "utf8" });
  if (seed.status !== 0) {
    console.error(`${seed.stdout || ""}\n${seed.stderr || ""}`.trim());
    fail("Falha ao carregar os dados de demonstração.");
  }
  const lastLine = (seed.stdout || "").trim().split(/\r?\n/).pop();
  ok(lastLine || "Dados de demonstração verificados");

  // Versões do TACO com login: garante que exista um administrador para entrar no sistema.
  if (fs.existsSync(path.join(ROOT, "scripts", "ensure-admin.js"))) {
    const admin = spawnSync("node", ["scripts/ensure-admin.js"], { cwd: ROOT, encoding: "utf8" });
    if (admin.status !== 0) {
      console.error(`${admin.stdout || ""}\n${admin.stderr || ""}`.trim());
      fail("Falha ao preparar o usuário administrador.");
    }
    for (const line of (admin.stdout || "").split(/\r?\n/).filter(Boolean)) {
      if (line.startsWith("LOGIN_INICIAL=")) adminLogin = line.slice("LOGIN_INICIAL=".length);
      else ok(line);
    }
  }
}

// ---------- 6) servidores ----------
const children = [];
let shuttingDown = false;

function killTree(child) {
  try {
    if (isWin) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(-child.pid, "SIGTERM");
  } catch {
    /* já encerrou */
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${yellow("Encerrando API e interface...")}`);
  for (const child of children) killTree(child);
  console.log("Pronto. O banco continua ligado e os dados ficam guardados.");
  console.log("Para desligar também o banco:  node scripts/start.js --parar");
  setTimeout(() => process.exit(code), 400);
}

function startProcess(label, tint, command, commandArgs, cwd, extraEnv = {}) {
  const prefix = tint(`[${label}]`) + " ";
  const child = spawn(command, commandArgs, {
    cwd,
    shell: true,
    detached: !isWin,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: color ? "1" : "0", ...extraEnv },
  });
  for (const [stream, target] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) if (line.trim()) target.write(`${prefix}${line}\n`);
    });
  }
  child.on("exit", (code) => {
    if (shuttingDown) return;
    console.error(`\n${red("ERRO")}  O processo ${label} parou inesperadamente (código ${code}). Veja as mensagens acima.`);
    shutdown(1);
  });
  children.push(child);
  return child;
}

async function startServers(env) {
  const apiPort = Number(env.PORT) || 3333;
  const webPort = 5173;

  for (const [port, name] of [[apiPort, "a API"], [webPort, "a interface"]]) {
    if (!(await isPortFree(port))) {
      fail(`A porta ${port} (${name}) já está em uso.`, [
        "Provavelmente o TACO já está rodando em outro terminal do VS Code. Feche-o (Ctrl+C) ou use a lixeira do terminal e repita.",
        "Se for outro programa, feche-o ou mude a porta (PORT no .env para a API).",
      ]);
    }
  }

  startProcess("API", cyan, "npm", ["run", "dev"], ROOT);
  startProcess("WEB", green, "npm", ["run", "dev", "--", "--strictPort"], FRONTEND, { API_PORT: String(apiPort) });

  note("Aguardando a API e a interface ficarem prontas...");
  const apiUp = await waitForHttp(`http://localhost:${apiPort}/api/health`, 60_000);
  const webUp = await waitForHttp(`http://localhost:${webPort}/`, 60_000);
  if (!apiUp || !webUp) {
    fail(`${!apiUp ? "A API" : "A interface"} não respondeu em 60 segundos.`, ["Veja as mensagens [API] / [WEB] acima para o motivo."]);
  }

  const url = `http://localhost:${webPort}`;
  console.log(`\n${green(bold("TACO está no ar!"))}`);
  console.log(`  Sistema (abra no navegador):  ${bold(url)}`);
  console.log(`  API (teste de saúde):         http://localhost:${apiPort}/api/health`);
  if (adminLogin) {
    console.log(`\n  ${bold("Primeiro acesso (administrador criado agora):")}`);
    console.log(`  ${adminLogin}`);
    console.log("  O sistema vai pedir uma NOVA senha no primeiro acesso (a troca é obrigatória).");
    console.log("  Depois de trocá-la, a senha inicial do .env (ADMIN_INITIAL_PASSWORD) não vale mais; pode apagá-la de lá.");
  }
  console.log(`\n  Para parar: pressione ${bold("Ctrl+C")} neste terminal.\n`);

  if (!NO_BROWSER) {
    try {
      if (isWin) spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
      else spawn(process.platform === "darwin" ? "open" : "xdg-open", [url], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
    } catch {
      /* sem navegador: tudo bem */
    }
  }
}

// ---------- principal ----------
async function main() {
  if (args.includes("--ajuda") || args.includes("-h")) {
    console.log("Uso: node scripts/start.js [--parar] [--sem-navegador]\n  (sem opções) prepara tudo e inicia o TACO\n  --parar          desliga o container do banco (os dados continuam guardados)\n  --sem-navegador  não abre o navegador automaticamente");
    return;
  }

  if (args.includes("--parar")) {
    const result = docker(["compose", "stop"], { stdio: "inherit" });
    if (result.error) fail("Docker não encontrado.");
    console.log(result.status === 0 ? "Banco desligado. Os dados continuam guardados no volume do Docker." : "Não foi possível desligar o banco.");
    return;
  }

  console.log(bold("\nTACO — Sistema de Controle de Estoque de Materiais de TI"));

  step(1, "Verificando o ambiente");
  checkNode();

  step(2, "Configuração (.env)");
  const env = ensureEnv();

  step(3, "Banco de dados (PostgreSQL no Docker)");
  await ensureDocker(env);

  step(4, "Dependências");
  if (needsInstall(ROOT)) npmInstall(ROOT, "backend");
  else ok("Backend: dependências já instaladas");
  if (needsInstall(FRONTEND)) npmInstall(FRONTEND, "frontend");
  else ok("Frontend: dependências já instaladas");

  step(5, "Tabelas e dados de demonstração");
  prepareDatabase();

  step(6, "Iniciando o sistema");
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  await startServers(env);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
