// cli.test.ts — bin/ara661 de verdade: demo, detectar, grafico, erros.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(RAIZ, "bin", "ara661");

function rodar(...args: string[]) {
  return spawnSync(BIN, args, { encoding: "utf8" });
}

test("--version e --help", () => {
  assert.match(execFileSync(BIN, ["--version"], { encoding: "utf8" }), /ara661 1\.0\.0/);
  const ajuda = execFileSync(BIN, ["--help"], { encoding: "utf8" });
  assert.match(ajuda, /detectar itens\.json/);
  assert.match(ajuda, /127\.0\.0\.1:6610/);
  assert.equal(rodar("comando-que-nao-existe").status, 1);
});

test("demo e demo --json com placar fixo", () => {
  const demo = execFileSync(BIN, ["demo"], { encoding: "utf8" });
  assert.match(demo, /Placar da mesa: 4 pares casados/);
  assert.match(demo, /apagar 0/);
  const json = JSON.parse(execFileSync(BIN, ["demo", "--json"], { encoding: "utf8" }));
  assert.equal(json.resultado.plano.grupos, 4);
  assert.equal(json.resultado.arquivos.estatisticas.gruposQuase, 1);
});

test("grafico imprime SVG determinístico", () => {
  const g1 = execFileSync(BIN, ["grafico"], { encoding: "utf8" });
  const g2 = execFileSync(BIN, ["grafico"], { encoding: "utf8" });
  assert.equal(g1, g2);
  assert.match(g1, /^<svg /);
});

test("detectar exemplo/itens.json e arquivo temporário", () => {
  const exemplo = rodar("detectar", join(RAIZ, "exemplo", "itens.json"));
  assert.equal(exemplo.status, 0);
  assert.match(exemplo.stdout, /\[A1\] par EXATO/);
  assert.match(exemplo.stdout, /\[C2\] par QUASE/);
  assert.ok(!exemplo.stdout.includes("ana.souza@exemplo.com"));

  const pasta = mkdtempSync(join(tmpdir(), "ara661-cli-"));
  try {
    const arquivo = join(pasta, "itens.json");
    writeFileSync(
      arquivo,
      JSON.stringify({
        arquivos: [],
        contatos: [
          { nome: "Bia Lima", email: "bia@exemplo.com", telefone: "11 91111-2222" },
          { nome: "Bia Lima", email: "BIA@exemplo.com", telefone: "+55 11 91111-2222" },
        ],
      }),
    );
    const json = JSON.parse(execFileSync(BIN, ["detectar", arquivo, "--json"], { encoding: "utf8" }));
    assert.equal(json.resultado.contatos.estatisticas.gruposExatos, 1);
    assert.equal(rodar("detectar", join(pasta, "nao-existe.json")).status, 1);
    writeFileSync(arquivo, "{quebrado");
    assert.equal(rodar("detectar", arquivo).status, 1);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});
