// demo.ts — demonstração determinística e offline do ARA 661.
// Lê exemplo/itens.json (dados fictícios fixos: 5 arquivos e
// 5 contatos) e roda a detecção completa. Nada real é tocado.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { detectar, validarEntrada } from "./duplicados.ts";
import type { Entrada, Grupo, ItemArquivo, ItemContato, Resultado } from "./duplicados.ts";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

export interface Demo {
  entrada: Entrada;
  resultado: Resultado;
}

export function executarDemo(): Demo {
  const entrada = validarEntrada(
    JSON.parse(readFileSync(join(RAIZ, "exemplo", "itens.json"), "utf8")),
  );
  return { entrada, resultado: detectar(entrada) };
}

function linhasGrupo<T extends ItemArquivo | ItemContato>(
  grupo: Grupo<T>,
  detalhe: (item: T) => string,
): string[] {
  const rotulo = grupo.tipo === "exato" ? "EXATO" : `QUASE (similaridade ${grupo.similaridade})`;
  const linhas = [`  [${grupo.id}] par ${rotulo} — canônico: ${grupo.canonico.nome}`];
  for (const item of grupo.itens) {
    const acao = grupo.acoes.find((a) => a.indice === item.indice)!;
    const selo =
      acao.acao === "manter" ? "manter  " : acao.exigeRevisao ? "arquivar?" : "arquivar";
    linhas.push(`    ${selo}  ${item.nome} — ${detalhe(item)}`);
  }
  for (const par of grupo.pares) linhas.push(`    por quê: ${par.motivo}`);
  for (const conflito of grupo.conflitos) {
    linhas.push(`    conflito em ${conflito.campo}: ${conflito.valores.join(" × ")}`);
  }
  return linhas;
}

export function relatorioResultado(resultado: Resultado): string {
  const a = resultado.arquivos.estatisticas;
  const c = resultado.contatos.estatisticas;
  const p = resultado.plano;
  const linhas: string[] = [
    "Arquivos (SHA-256 exato; quase por Jaccard de shingles ≥ 0,60):",
  ];
  for (const g of resultado.arquivos.grupos) {
    linhas.push(...linhasGrupo(g, (i) => `${i.tamanhoBytes} bytes, sha256 ${i.hashCurto}…`));
  }
  for (const u of resultado.arquivos.unicos) {
    linhas.push(`  sem par: ${u.nome} — ${u.tamanhoBytes} bytes, sha256 ${u.hashCurto}…`);
  }
  linhas.push(
    `  → ${a.total} arquivos · ${a.gruposExatos} grupo exato · ${a.gruposQuase} quase · ${a.unicos} único`,
    "",
    "Contatos (e-mail/telefone normalizados; quase por nome parecido ≥ 0,70):",
  );
  for (const g of resultado.contatos.grupos) {
    linhas.push(
      ...linhasGrupo(g, (i) => `${i.emailMascarado || "sem e-mail"}, ${i.telefoneMascarado || "sem telefone"}`),
    );
  }
  for (const u of resultado.contatos.unicos) {
    linhas.push(`  sem par: ${u.nome} — ${u.emailMascarado}, ${u.telefoneMascarado}`);
  }
  linhas.push(
    `  → ${c.total} contatos · ${c.gruposExatos} grupo exato · ${c.gruposQuase} quase · ${c.unicos} único`,
    "",
    `Placar da mesa: ${p.grupos} pares casados · manter ${p.manter} canônicos · ` +
      `arquivar ${p.arquivar} cópias (${p.arquivarAposRevisao} só após revisão) · ` +
      `${p.conflitos} campos em conflito · apagar ${p.apagar}`,
    resultado.aviso,
  );
  return linhas.join("\n") + "\n";
}

export function relatorioDemo(demo: Demo): string {
  return (
    "ARA 661 · Detector de Duplicados — demonstração (offline, dados fictícios)\n" +
    "Mesa de jogo da memória: cada par de cartas iguais é um duplicado achado.\n\n" +
    relatorioResultado(demo.resultado)
  );
}
