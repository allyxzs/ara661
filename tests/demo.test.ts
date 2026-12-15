// demo.test.ts — demo e gráfico determinísticos, placar fixo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { executarDemo, relatorioDemo } from "../src/demo.ts";
import { gerarGrafico } from "../src/grafico.ts";

test("demo: placar fixo da mesa (4 pares, 2 únicos, apagar 0)", () => {
  const { resultado } = executarDemo();
  assert.deepEqual(resultado.arquivos.estatisticas, {
    total: 5, grupos: 2, gruposExatos: 1, gruposQuase: 1,
    itensEmGrupos: 4, unicos: 1, arquivar: 2,
  });
  assert.deepEqual(resultado.contatos.estatisticas, {
    total: 5, grupos: 2, gruposExatos: 1, gruposQuase: 1,
    itensEmGrupos: 4, unicos: 1, arquivar: 2,
  });
  assert.deepEqual(resultado.plano, {
    grupos: 4, manter: 4, arquivar: 4, arquivarAposRevisao: 2,
    conflitos: 7, apagar: 0,
  });
  assert.equal(resultado.arquivos.unicos[0].nome, "lista-compras.txt");
  assert.equal(resultado.contatos.unicos[0].nome, "Carlos Mendes");
});

test("demo determinística e relatório mascarado", () => {
  const r1 = relatorioDemo(executarDemo());
  const r2 = relatorioDemo(executarDemo());
  assert.equal(r1, r2);
  assert.match(r1, /Placar da mesa: 4 pares casados/);
  assert.match(r1, /a•••@exemplo\.com/);
  assert.ok(!r1.includes("ana.souza@exemplo.com"));
  assert.ok(!r1.includes("98765"));
});

test("grafico SVG determinístico byte a byte", () => {
  const g1 = gerarGrafico();
  const g2 = gerarGrafico();
  assert.equal(g1, g2);
  assert.match(g1, /^<svg /);
  assert.match(g1, /placar da mesa de memória/);
  assert.match(g1, /4 pares casados/);
});
