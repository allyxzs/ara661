// duplicados.ts — núcleo do ARA 661 Detector de Duplicados.
//
// Duas frentes, tudo local e determinístico:
//   arquivos: duplicado EXATO por SHA-256 do conteúdo (node:crypto);
//             QUASE-duplicado por similaridade de Jaccard sobre
//             shingles de 3 palavras (texto normalizado: minúsculas,
//             sem acento nem pontuação), limiar >= 0,60.
//   contatos: duplicado EXATO por e-mail normalizado (caixa baixa,
//             sem espaços) ou telefone normalizado (só dígitos, DDI
//             55 removido quando presente); QUASE-duplicado por nome
//             parecido (máx. entre Jaccard de tokens e razão de
//             Levenshtein sobre o nome normalizado), limiar >= 0,70.
//
// O plano de fusão é dry-run por construção: nada é apagado, nunca.
// Por grupo, um canônico é escolhido (arquivos: conteúdo mais longo;
// contatos: cadastro mais completo, depois nome mais longo; empate =
// ordem de entrada), os demais são marcados "arquivar" (guardar fora
// do caminho, não excluir) e os campos em conflito são listados.
// Grupos "quase" exigem revisão humana antes de arquivar.
// E-mails e telefones saem sempre mascarados (a•••@exemplo.com,
// ••••4321); conteúdo de arquivo nunca é ecoado, só hash curto.

import { createHash } from "node:crypto";

export const LIMIAR_ARQUIVOS = 0.6;
export const LIMIAR_CONTATOS = 0.7;
const MAX_ITENS = 5000;

export class ErroDuplicados extends Error {}

export interface ArquivoEntrada {
  nome: string;
  conteudo: string;
}

export interface ContatoEntrada {
  nome: string;
  email: string;
  telefone: string;
}

export interface Entrada {
  arquivos: ArquivoEntrada[];
  contatos: ContatoEntrada[];
}

export type TipoGrupo = "exato" | "quase";

export interface AcaoFusao {
  indice: number;
  nome: string;
  acao: "manter" | "arquivar";
  exigeRevisao: boolean;
  motivo: string;
}

export interface Conflito {
  campo: string;
  valores: string[];
}

export interface ParLigado {
  a: number;
  b: number;
  similaridade: number;
  motivo: string;
}

export interface Grupo<T> {
  id: string;
  tipo: TipoGrupo;
  similaridade: number;
  itens: T[];
  pares: ParLigado[];
  canonico: { indice: number; nome: string };
  acoes: AcaoFusao[];
  conflitos: Conflito[];
}

export interface ItemArquivo {
  indice: number;
  nome: string;
  tamanhoBytes: number;
  hashCurto: string;
}

export interface ItemContato {
  indice: number;
  nome: string;
  emailMascarado: string;
  telefoneMascarado: string;
}

export interface EstatisticasFrente {
  total: number;
  grupos: number;
  gruposExatos: number;
  gruposQuase: number;
  itensEmGrupos: number;
  unicos: number;
  arquivar: number;
}

export interface Resultado {
  limiares: { arquivos: number; contatos: number };
  arquivos: {
    grupos: Grupo<ItemArquivo>[];
    unicos: ItemArquivo[];
    estatisticas: EstatisticasFrente;
  };
  contatos: {
    grupos: Grupo<ItemContato>[];
    unicos: ItemContato[];
    estatisticas: EstatisticasFrente;
  };
  plano: {
    grupos: number;
    manter: number;
    arquivar: number;
    arquivarAposRevisao: number;
    conflitos: number;
    apagar: 0;
  };
  aviso: string;
}

// ---------- normalização e máscaras ----------

export function normalizarTexto(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Só dígitos; remove o DDI 55 se o número vier com ele (12–13 dígitos). */
export function normalizarTelefone(telefone: string): string {
  let digitos = telefone.replace(/\D/g, "");
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) {
    digitos = digitos.slice(2);
  }
  return digitos;
}

export function mascararEmail(email: string): string {
  const e = normalizarEmail(email);
  if (!e) return "";
  const arroba = e.indexOf("@");
  if (arroba <= 0) return `${e[0]}•••`;
  return `${e[0]}•••@${e.slice(arroba + 1)}`;
}

export function mascararTelefone(telefone: string): string {
  const d = normalizarTelefone(telefone);
  if (!d) return "";
  return `••••${d.slice(-4)}`;
}

export function hashConteudo(conteudo: string): string {
  return createHash("sha256").update(conteudo, "utf8").digest("hex");
}

// ---------- similaridade ----------

/** Shingles de 3 palavras; texto curto demais cai para tokens soltos. */
export function shingles(conteudo: string): Set<string> {
  const tokens = normalizarTexto(conteudo).split(" ").filter(Boolean);
  const conjunto = new Set<string>();
  if (tokens.length < 3) {
    for (const t of tokens) conjunto.add(t);
    return conjunto;
  }
  for (let i = 0; i + 3 <= tokens.length; i++) {
    conjunto.add(tokens.slice(i, i + 3).join(" "));
  }
  return conjunto;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let intersecao = 0;
  for (const x of a) if (b.has(x)) intersecao++;
  const uniao = a.size + b.size - intersecao;
  return uniao === 0 ? 0 : intersecao / uniao;
}

export function similaridadeTexto(a: string, b: string): number {
  return jaccard(shingles(a), shingles(b));
}

function levenshtein(a: string, b: string): number {
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let anterior = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      const atual = Math.min(dp[j] + 1, dp[j - 1] + 1, anterior + custo);
      anterior = dp[j];
      dp[j] = atual;
    }
  }
  return dp[b.length];
}

export function similaridadeNome(a: string, b: string): number {
  const na = normalizarTexto(a);
  const nb = normalizarTexto(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const tokens = jaccard(new Set(na.split(" ")), new Set(nb.split(" ")));
  const edicao = 1 - levenshtein(na, nb) / Math.max(na.length, nb.length);
  return Math.max(tokens, edicao);
}

function arredondar(x: number): number {
  return Math.round(x * 1000) / 1000;
}

// ---------- validação da entrada ----------

function objeto(valor: unknown, rotulo: string): Record<string, unknown> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    throw new ErroDuplicados(`${rotulo} precisa ser um objeto JSON`);
  }
  return valor as Record<string, unknown>;
}

function textoOpcional(valor: unknown, rotulo: string): string {
  if (valor === undefined || valor === null) return "";
  if (typeof valor !== "string") throw new ErroDuplicados(`${rotulo} precisa ser texto`);
  return valor;
}

export function validarEntrada(dados: unknown): Entrada {
  const raiz = objeto(dados, "a entrada");
  const arquivosBrutos = raiz.arquivos ?? [];
  const contatosBrutos = raiz.contatos ?? [];
  if (!Array.isArray(arquivosBrutos)) throw new ErroDuplicados('"arquivos" precisa ser uma lista');
  if (!Array.isArray(contatosBrutos)) throw new ErroDuplicados('"contatos" precisa ser uma lista');
  if (arquivosBrutos.length > MAX_ITENS || contatosBrutos.length > MAX_ITENS) {
    throw new ErroDuplicados(`limite de ${MAX_ITENS} itens por frente`);
  }
  const arquivos = arquivosBrutos.map((bruto, i) => {
    const item = objeto(bruto, `arquivos[${i}]`);
    const nome = textoOpcional(item.nome, `arquivos[${i}].nome`).trim();
    if (!nome) throw new ErroDuplicados(`arquivos[${i}].nome é obrigatório`);
    if (typeof item.conteudo !== "string") {
      throw new ErroDuplicados(`arquivos[${i}].conteudo precisa ser texto`);
    }
    return { nome, conteudo: item.conteudo };
  });
  const contatos = contatosBrutos.map((bruto, i) => {
    const item = objeto(bruto, `contatos[${i}]`);
    const nome = textoOpcional(item.nome, `contatos[${i}].nome`).trim();
    if (!nome) throw new ErroDuplicados(`contatos[${i}].nome é obrigatório`);
    return {
      nome,
      email: textoOpcional(item.email, `contatos[${i}].email`),
      telefone: textoOpcional(item.telefone, `contatos[${i}].telefone`),
    };
  });
  return { arquivos, contatos };
}

// ---------- agrupamento (union-find) ----------

interface Ligacao extends ParLigado {
  exata: boolean;
}

function agrupar(total: number, ligacoes: Ligacao[]): number[][] {
  const pai = Array.from({ length: total }, (_, i) => i);
  const achar = (x: number): number => (pai[x] === x ? x : (pai[x] = achar(pai[x])));
  for (const l of ligacoes) {
    const ra = achar(l.a);
    const rb = achar(l.b);
    if (ra !== rb) pai[rb] = ra;
  }
  const porRaiz = new Map<number, number[]>();
  for (let i = 0; i < total; i++) {
    const r = achar(i);
    if (!porRaiz.has(r)) porRaiz.set(r, []);
    porRaiz.get(r)!.push(i);
  }
  return [...porRaiz.values()].sort((a, b) => a[0] - b[0]);
}

function estatisticas<T>(
  total: number,
  grupos: Grupo<T>[],
  unicos: T[],
): EstatisticasFrente {
  return {
    total,
    grupos: grupos.length,
    gruposExatos: grupos.filter((g) => g.tipo === "exato").length,
    gruposQuase: grupos.filter((g) => g.tipo === "quase").length,
    itensEmGrupos: grupos.reduce((s, g) => s + g.itens.length, 0),
    unicos: unicos.length,
    arquivar: grupos.reduce((s, g) => s + g.acoes.filter((a) => a.acao === "arquivar").length, 0),
  };
}

function montarGrupo<T>(
  id: string,
  membros: number[],
  ligacoes: Ligacao[],
  itens: T[],
  canonico: number,
  nomeDe: (i: number) => string,
  conflitos: Conflito[],
  motivoCanonico: string,
): Grupo<T> {
  const dentro = ligacoes.filter((l) => membros.includes(l.a) && membros.includes(l.b));
  // "exato" só se as ligações exatas sozinhas já juntam todo o grupo.
  const componentesExatos = agrupar(
    Math.max(...membros) + 1,
    dentro.filter((l) => l.exata),
  ).filter((c) => c.some((i) => membros.includes(i)));
  const tipo: TipoGrupo = componentesExatos.length === 1 ? "exato" : "quase";
  const similaridade =
    tipo === "exato" ? 1 : arredondar(Math.min(...dentro.map((l) => l.similaridade)));
  return {
    id,
    tipo,
    similaridade,
    itens: membros.map((i) => itens[i]),
    pares: dentro.map(({ a, b, similaridade: s, motivo }) => ({
      a,
      b,
      similaridade: arredondar(s),
      motivo,
    })),
    canonico: { indice: canonico, nome: nomeDe(canonico) },
    acoes: membros.map((i) => ({
      indice: i,
      nome: nomeDe(i),
      acao: i === canonico ? ("manter" as const) : ("arquivar" as const),
      exigeRevisao: i !== canonico && tipo === "quase",
      motivo:
        i === canonico
          ? motivoCanonico
          : tipo === "quase"
            ? "quase-duplicado: arquivar só depois da sua revisão (nunca apagar)"
            : "cópia exata do canônico: arquivar fora do caminho (nunca apagar)",
    })),
    conflitos,
  };
}

// ---------- frente arquivos ----------

function detectarArquivos(arquivos: ArquivoEntrada[]) {
  const hashes = arquivos.map((a) => hashConteudo(a.conteudo));
  const conjuntos = arquivos.map((a) => shingles(a.conteudo));
  const ligacoes: Ligacao[] = [];
  for (let i = 0; i < arquivos.length; i++) {
    for (let j = i + 1; j < arquivos.length; j++) {
      if (hashes[i] === hashes[j]) {
        ligacoes.push({
          a: i, b: j, similaridade: 1, exata: true,
          motivo: `SHA-256 idêntico (${hashes[i].slice(0, 12)}…)`,
        });
      } else {
        const s = jaccard(conjuntos[i], conjuntos[j]);
        if (s >= LIMIAR_ARQUIVOS) {
          ligacoes.push({
            a: i, b: j, similaridade: s, exata: false,
            motivo: `texto parecido: Jaccard de shingles ${arredondar(s)} ≥ ${LIMIAR_ARQUIVOS}`,
          });
        }
      }
    }
  }
  const itens: ItemArquivo[] = arquivos.map((a, i) => ({
    indice: i,
    nome: a.nome,
    tamanhoBytes: Buffer.byteLength(a.conteudo, "utf8"),
    hashCurto: hashes[i].slice(0, 12),
  }));
  const grupos: Grupo<ItemArquivo>[] = [];
  const unicos: ItemArquivo[] = [];
  for (const membros of agrupar(arquivos.length, ligacoes)) {
    if (membros.length === 1) {
      unicos.push(itens[membros[0]]);
      continue;
    }
    // Canônico: conteúdo mais longo; empate = primeiro da lista.
    const canonico = [...membros].sort(
      (x, y) => arquivos[y].conteudo.length - arquivos[x].conteudo.length || x - y,
    )[0];
    const conflitos: Conflito[] = [];
    const nomes = [...new Set(membros.map((i) => arquivos[i].nome))];
    if (nomes.length > 1) conflitos.push({ campo: "nome", valores: nomes });
    const tamanhos = [...new Set(membros.map((i) => itens[i].tamanhoBytes))];
    if (tamanhos.length > 1) {
      conflitos.push({ campo: "tamanhoBytes", valores: tamanhos.map(String) });
    }
    const hashesGrupo = [...new Set(membros.map((i) => itens[i].hashCurto))];
    if (hashesGrupo.length > 1) conflitos.push({ campo: "sha256", valores: hashesGrupo });
    grupos.push(
      montarGrupo(
        `A${grupos.length + 1}`,
        membros,
        ligacoes,
        itens,
        canonico,
        (i) => arquivos[i].nome,
        conflitos,
        "canônico: conteúdo mais longo do grupo (empate = primeiro da lista)",
      ),
    );
  }
  return { grupos, unicos, estatisticas: estatisticas(arquivos.length, grupos, unicos) };
}

// ---------- frente contatos ----------

function detectarContatos(contatos: ContatoEntrada[]) {
  const emails = contatos.map((c) => normalizarEmail(c.email));
  const telefones = contatos.map((c) => normalizarTelefone(c.telefone));
  const ligacoes: Ligacao[] = [];
  for (let i = 0; i < contatos.length; i++) {
    for (let j = i + 1; j < contatos.length; j++) {
      const mesmoEmail = emails[i] !== "" && emails[i] === emails[j];
      const mesmoTelefone = telefones[i] !== "" && telefones[i] === telefones[j];
      if (mesmoEmail || mesmoTelefone) {
        const motivos: string[] = [];
        if (mesmoEmail) motivos.push(`mesmo e-mail (${mascararEmail(emails[i])})`);
        if (mesmoTelefone) motivos.push(`mesmo telefone (${mascararTelefone(telefones[i])})`);
        ligacoes.push({ a: i, b: j, similaridade: 1, exata: true, motivo: motivos.join(" e ") });
      } else {
        const s = similaridadeNome(contatos[i].nome, contatos[j].nome);
        if (s >= LIMIAR_CONTATOS) {
          ligacoes.push({
            a: i, b: j, similaridade: s, exata: false,
            motivo: `nome parecido: similaridade ${arredondar(s)} ≥ ${LIMIAR_CONTATOS}`,
          });
        }
      }
    }
  }
  const itens: ItemContato[] = contatos.map((c, i) => ({
    indice: i,
    nome: c.nome,
    emailMascarado: mascararEmail(c.email),
    telefoneMascarado: mascararTelefone(c.telefone),
  }));
  const completude = (i: number) =>
    [contatos[i].nome, emails[i], telefones[i]].filter(Boolean).length;
  const grupos: Grupo<ItemContato>[] = [];
  const unicos: ItemContato[] = [];
  for (const membros of agrupar(contatos.length, ligacoes)) {
    if (membros.length === 1) {
      unicos.push(itens[membros[0]]);
      continue;
    }
    // Canônico: cadastro mais completo; depois nome mais longo; empate = primeiro.
    const canonico = [...membros].sort(
      (x, y) =>
        completude(y) - completude(x) ||
        contatos[y].nome.length - contatos[x].nome.length ||
        x - y,
    )[0];
    const conflitos: Conflito[] = [];
    const nomes = [...new Set(membros.map((i) => contatos[i].nome))];
    if (nomes.length > 1) conflitos.push({ campo: "nome", valores: nomes });
    const emailsGrupo = [...new Set(membros.map((i) => emails[i]).filter(Boolean))];
    if (emailsGrupo.length > 1) {
      conflitos.push({ campo: "email", valores: emailsGrupo.map(mascararEmail) });
    }
    const telefonesGrupo = [...new Set(membros.map((i) => telefones[i]).filter(Boolean))];
    if (telefonesGrupo.length > 1) {
      conflitos.push({ campo: "telefone", valores: telefonesGrupo.map(mascararTelefone) });
    }
    grupos.push(
      montarGrupo(
        `C${grupos.length + 1}`,
        membros,
        ligacoes,
        itens,
        canonico,
        (i) => contatos[i].nome,
        conflitos,
        "canônico: cadastro mais completo (empate = nome mais longo, depois o primeiro)",
      ),
    );
  }
  return { grupos, unicos, estatisticas: estatisticas(contatos.length, grupos, unicos) };
}

// ---------- entrada principal ----------

export function detectar(entrada: Entrada): Resultado {
  const arquivos = detectarArquivos(entrada.arquivos);
  const contatos = detectarContatos(entrada.contatos);
  const todos = [...arquivos.grupos, ...contatos.grupos];
  const acoes = todos.flatMap((g) => g.acoes);
  return {
    limiares: { arquivos: LIMIAR_ARQUIVOS, contatos: LIMIAR_CONTATOS },
    arquivos,
    contatos,
    plano: {
      grupos: todos.length,
      manter: acoes.filter((a) => a.acao === "manter").length,
      arquivar: acoes.filter((a) => a.acao === "arquivar").length,
      arquivarAposRevisao: acoes.filter((a) => a.exigeRevisao).length,
      conflitos: todos.reduce((s, g) => s + g.conflitos.length, 0),
      apagar: 0,
    },
    aviso:
      "Plano de fusão em dry-run: nada foi apagado nem alterado. " +
      "Arquivar = guardar a cópia fora do caminho; grupos quase-duplicados " +
      "só devem ser arquivados depois da sua revisão.",
  };
}
