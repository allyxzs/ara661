// servidor.test.ts — API JSON em 127.0.0.1, porta efêmera.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor, PORTA_PADRAO } from "../src/servidor.ts";

let servidor: Server;
let base: string;

async function chamar(caminho: string, metodo = "GET", corpo?: unknown) {
  const r = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: r.status, dados: (await r.json().catch(() => ({}))) as Record<string, any> };
}

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("porta padrão é 6610", () => {
  assert.equal(PORTA_PADRAO, 6610);
});

test("GET / serve a mesa de memória sem CDN", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /MESA DA MEMÓRIA/);
  assert.match(html, /pares casados/);
  assert.match(html, /relatorio-janeiro\.txt/);
  assert.match(html, /a•••@exemplo\.com/);
  assert.ok(!html.includes("ana.souza@exemplo.com"));
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1)/);
});

test("health e demo", async () => {
  const health = await chamar("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.dados.ok, true);
  assert.equal(health.dados.agente, "ara661");
  assert.equal(health.dados.porta, 6610);
  const demo = await chamar("/api/demo");
  assert.equal(demo.status, 200);
  assert.equal(demo.dados.resultado.plano.grupos, 4);
  assert.equal(demo.dados.resultado.plano.apagar, 0);
});

test("POST /api/detectar casa pares do corpo", async () => {
  const r = await chamar("/api/detectar", "POST", {
    arquivos: [
      { nome: "x.txt", conteudo: "conteúdo repetido" },
      { nome: "y.txt", conteudo: "conteúdo repetido" },
    ],
    contatos: [
      { nome: "Ana Souza", email: "ANA@exemplo.com", telefone: "+55 11 98765-4321" },
      { nome: "Ana Souza", email: "ana@exemplo.com", telefone: "(11) 98765-4321" },
    ],
  });
  assert.equal(r.status, 200);
  assert.equal(r.dados.resultado.plano.grupos, 2);
  assert.equal(r.dados.resultado.arquivos.estatisticas.gruposExatos, 1);
  assert.equal(r.dados.resultado.contatos.estatisticas.gruposExatos, 1);
});

test("erros: entrada inválida 400, rota 404, método 405", async () => {
  const ruim = await chamar("/api/detectar", "POST", { arquivos: [{ nome: "a.txt" }] });
  assert.equal(ruim.status, 400);
  assert.equal(ruim.dados.ok, false);
  assert.equal((await chamar("/api/nada")).status, 404);
  assert.equal((await chamar("/api/detectar", "GET")).status, 405);
  assert.equal((await chamar("/api/health", "POST", {})).status, 405);
});
