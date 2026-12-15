// main.ts — CLI do ARA 661 Detector de Duplicados.
//
//   bin/ara661 demo [--json]
//   bin/ara661 detectar <itens.json> [--json]
//   bin/ara661 grafico [arquivo]
//   bin/ara661 serve [--porta 6610]
//
// itens.json: {"arquivos":[{"nome":"...","conteudo":"..."}],
//              "contatos":[{"nome":"...","email":"...","telefone":"..."}]}
// O plano de fusão é sempre dry-run: nada é apagado nem alterado.

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { executarDemo, relatorioDemo, relatorioResultado } from "./demo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO, VERSAO } from "./servidor.ts";
import { detectar, validarEntrada, ErroDuplicados } from "./duplicados.ts";

export { VERSAO };

const AJUDA = `ARA 661 · Detector de Duplicados ${VERSAO}
Mesa de jogo da memória: cada par de cartas iguais é um duplicado achado.

Arquivos e contatos repetidos encontrados e fundidos — do jeito local
e privado. Arquivos: duplicado exato por SHA-256 do conteúdo e
quase-duplicado por similaridade de texto (Jaccard de shingles de
3 palavras, limiar 0,60). Contatos: exato por e-mail/telefone
normalizados (caixa baixa; só dígitos, sem o DDI 55) e quase por
nome parecido (similaridade ≥ 0,70). O plano de fusão é dry-run:
manter o canônico, arquivar as cópias, conflitos listados — nada é
apagado, e e-mails/telefones saem mascarados.

Uso:
  ./bin/ara661 demo                    demonstração offline (dados fictícios)
  ./bin/ara661 demo --json             a mesma demo em JSON
  ./bin/ara661 detectar itens.json     detecta duplicados do arquivo
  ./bin/ara661 detectar itens.json --json
  ./bin/ara661 grafico                 imprime assets/grafico.svg
  ./bin/ara661 grafico arq.svg         grava o gráfico em arq.svg
  ./bin/ara661 serve                   mesa web em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara661 --version               versão
  ./bin/ara661 help                    esta ajuda

Formato do itens.json:
  {"arquivos":[{"nome":"a.txt","conteudo":"..."}],
   "contatos":[{"nome":"Ana","email":"ana@exemplo.com","telefone":"+55 11 98765-4321"}]}

Canônico do grupo: arquivos, o conteúdo mais longo; contatos, o
cadastro mais completo (empate = nome mais longo, depois o primeiro).
Grupos quase-duplicados só devem ser arquivados após a sua revisão.
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

function posicionais(args: string[]): string[] {
  const comValor = new Set(["--porta"]);
  const r: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (comValor.has(args[i])) i++;
    else if (!args[i].startsWith("--")) r.push(args[i]);
  }
  return r;
}

export function executar(argv: string[]): number {
  const [comando, ...args] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "-v":
      case "version":
        console.log(`ara661 ${VERSAO}`);
        return 0;
      case "demo": {
        const demo = executarDemo();
        if (args.includes("--json")) {
          console.log(JSON.stringify({ ok: true, resultado: demo.resultado }, null, 2));
        } else {
          process.stdout.write(relatorioDemo(demo));
        }
        return 0;
      }
      case "detectar": {
        const [arquivo] = posicionais(args);
        if (!arquivo) throw new ErroDuplicados("uso: detectar <itens.json> [--json]");
        let dados: unknown;
        try {
          dados = JSON.parse(readFileSync(arquivo, "utf8"));
        } catch (erro) {
          if (erro instanceof SyntaxError) {
            throw new ErroDuplicados(`${arquivo} não é JSON válido`);
          }
          throw new ErroDuplicados(`não consegui ler ${arquivo}`);
        }
        const resultado = detectar(validarEntrada(dados));
        if (args.includes("--json")) {
          console.log(JSON.stringify({ ok: true, resultado }, null, 2));
        } else {
          process.stdout.write(
            `ARA 661 · Detector de Duplicados — ${arquivo}\n\n` + relatorioResultado(resultado),
          );
        }
        return 0;
      }
      case "grafico": {
        const svg = gerarGrafico();
        const destino = posicionais(args)[0];
        if (destino) writeFileSync(destino, svg);
        else process.stdout.write(svg);
        return 0;
      }
      case "serve": {
        const portaBruta = opcao(args, "--porta");
        const porta = portaBruta === undefined ? PORTA_PADRAO : Number(portaBruta);
        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
          throw new ErroDuplicados(`porta inválida: ${portaBruta}`);
        }
        servir(porta);
        return 0;
      }
      default:
        console.error(`comando desconhecido: ${comando}\n`);
        console.log(AJUDA);
        return 1;
    }
  } catch (erro) {
    if (erro instanceof ErroDuplicados) {
      console.error(`erro: ${erro.message}`);
      return 1;
    }
    throw erro;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = executar(process.argv.slice(2));
}
