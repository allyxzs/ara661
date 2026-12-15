// duplicados.test.ts — núcleo: hash exato, similaridade, normalização,
// plano de fusão, máscaras e validação.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectar,
  hashConteudo,
  mascararEmail,
  mascararTelefone,
  normalizarEmail,
  normalizarTelefone,
  similaridadeNome,
  similaridadeTexto,
  validarEntrada,
  ErroDuplicados,
  LIMIAR_ARQUIVOS,
  LIMIAR_CONTATOS,
} from "../src/duplicados.ts";

test("hash SHA-256 conhecido e estável", () => {
  assert.equal(
    hashConteudo("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.notEqual(hashConteudo("abc"), hashConteudo("abd"));
});

test("arquivos: par exato por hash, único fora do grupo", () => {
  const r = detectar({
    arquivos: [
      { nome: "a.txt", conteudo: "mesmo texto aqui" },
      { nome: "b.txt", conteudo: "mesmo texto aqui" },
      { nome: "c.txt", conteudo: "outra coisa bem diferente de tudo" },
    ],
    contatos: [],
  });
  assert.equal(r.arquivos.estatisticas.gruposExatos, 1);
  assert.equal(r.arquivos.estatisticas.unicos, 1);
  const grupo = r.arquivos.grupos[0];
  assert.equal(grupo.tipo, "exato");
  assert.equal(grupo.similaridade, 1);
  assert.equal(grupo.canonico.nome, "a.txt");
  assert.deepEqual(
    grupo.acoes.map((a) => a.acao),
    ["manter", "arquivar"],
  );
  assert.equal(r.plano.apagar, 0);
});

test("arquivos: quase-duplicado por Jaccard de shingles acima do limiar", () => {
  const base =
    "a reunião de segunda decidiu lançar a página em março e revisar o orçamento toda sexta";
  const variante =
    "a reunião de segunda decidiu lançar a página em abril e revisar o orçamento toda sexta";
  const s = similaridadeTexto(base, variante);
  assert.ok(s >= LIMIAR_ARQUIVOS, `similaridade ${s}`);
  assert.ok(similaridadeTexto(base, "receita de bolo de cenoura com cobertura") < LIMIAR_ARQUIVOS);
  const r = detectar({
    arquivos: [
      { nome: "v1.txt", conteudo: base },
      { nome: "v2.txt", conteudo: variante + "." },
    ],
    contatos: [],
  });
  assert.equal(r.arquivos.grupos[0].tipo, "quase");
  // canônico = conteúdo mais longo (v2), cópia exige revisão
  assert.equal(r.arquivos.grupos[0].canonico.nome, "v2.txt");
  const arquivar = r.arquivos.grupos[0].acoes.find((a) => a.acao === "arquivar")!;
  assert.equal(arquivar.exigeRevisao, true);
  assert.ok(r.arquivos.grupos[0].conflitos.some((c) => c.campo === "sha256"));
});

test("normalização de e-mail e telefone (caixa, DDI 55, pontuação)", () => {
  assert.equal(normalizarEmail("  ANA.Souza@Exemplo.COM "), "ana.souza@exemplo.com");
  assert.equal(normalizarTelefone("+55 11 98765-4321"), "11987654321");
  assert.equal(normalizarTelefone("(11) 98765-4321"), "11987654321");
  assert.equal(normalizarTelefone("55 11 3456-7890"), "1134567890");
  assert.equal(normalizarTelefone(""), "");
});

test("contatos: exato por e-mail/telefone normalizados, canônico mais completo", () => {
  const r = detectar({
    arquivos: [],
    contatos: [
      { nome: "Ana B. Souza", email: "ANA@exemplo.com", telefone: "" },
      { nome: "Ana Beatriz Souza", email: "ana@exemplo.com", telefone: "+55 11 98765-4321" },
      { nome: "Zeca Prado", email: "zeca@exemplo.com", telefone: "31 90000-1111" },
    ],
  });
  assert.equal(r.contatos.estatisticas.gruposExatos, 1);
  assert.equal(r.contatos.estatisticas.unicos, 1);
  // mais completo vence mesmo vindo depois
  assert.equal(r.contatos.grupos[0].canonico.nome, "Ana Beatriz Souza");
  assert.match(r.contatos.grupos[0].pares[0].motivo, /mesmo e-mail/);
});

test("contatos: quase por nome parecido, conflitos mascarados", () => {
  assert.ok(similaridadeNome("Mariana Costa Lima", "Mariana Costa") >= LIMIAR_CONTATOS);
  assert.ok(similaridadeNome("Mariana Costa", "Carlos Mendes") < LIMIAR_CONTATOS);
  const r = detectar({
    arquivos: [],
    contatos: [
      { nome: "Mariana Costa Lima", email: "mariana@exemplo.com", telefone: "11 97654-3210" },
      { nome: "Mariana Costa", email: "mari@exemplo.org", telefone: "21 96543-2109" },
    ],
  });
  const grupo = r.contatos.grupos[0];
  assert.equal(grupo.tipo, "quase");
  const texto = JSON.stringify(r);
  assert.ok(!texto.includes("mariana@exemplo.com"), "e-mail inteiro não vaza");
  assert.ok(!texto.includes("97654"), "telefone inteiro não vaza");
  assert.ok(texto.includes("m•••@exemplo.com"));
  assert.ok(texto.includes("••••3210"));
});

test("máscaras parciais", () => {
  assert.equal(mascararEmail("ana.souza@exemplo.com"), "a•••@exemplo.com");
  assert.equal(mascararEmail(""), "");
  assert.equal(mascararTelefone("+55 11 98765-4321"), "••••4321");
  assert.equal(mascararTelefone(""), "");
});

test("grupo misto: exato + variante vira quase, nada se apaga", () => {
  const texto =
    "o relatório mensal mostra vendas estáveis e estoque equilibrado em todas as lojas da região sul";
  const r = detectar({
    arquivos: [
      { nome: "r1.txt", conteudo: texto },
      { nome: "r2.txt", conteudo: texto },
      { nome: "r3.txt", conteudo: texto.replace("estáveis", "crescentes") },
    ],
    contatos: [],
  });
  assert.equal(r.arquivos.estatisticas.grupos, 1);
  assert.equal(r.arquivos.grupos[0].tipo, "quase");
  assert.equal(r.arquivos.grupos[0].itens.length, 3);
  assert.equal(r.plano.arquivar, 2);
  assert.equal(r.plano.apagar, 0);
});

test("validação rejeita entrada torta", () => {
  assert.throws(() => validarEntrada(null), ErroDuplicados);
  assert.throws(() => validarEntrada({ arquivos: "x" }), ErroDuplicados);
  assert.throws(() => validarEntrada({ arquivos: [{ nome: "a.txt" }] }), ErroDuplicados);
  assert.throws(() => validarEntrada({ contatos: [{ email: "a@b.c" }] }), ErroDuplicados);
  assert.deepEqual(validarEntrada({}), { arquivos: [], contatos: [] });
  const vazio = detectar({ arquivos: [], contatos: [] });
  assert.equal(vazio.plano.grupos, 0);
});
