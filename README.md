# ARA 661 · Detector de Duplicados

![Demonstração do ARA 661: os pares de cartas da mesa de memória sendo virados um a um](assets/demo.gif)

<p align="center">
  <img src="assets/logo.svg" width="150" alt="Logo do ARA 661: duas cartas iguais sobre o feltro verde">
</p>

**Arquivos e contatos repetidos encontrados e fundidos — mesa de jogo
da memória, nada sai desta máquina.**

O 661 é um agente local e privado da família ARA 6xx (Automação &
Integrações). Ele recebe uma lista de arquivos (nome + conteúdo) e de
contatos (nome, e-mail, telefone), casa os pares repetidos como num
jogo da memória e monta um **plano de fusão em dry-run**: qual item
fica (o canônico), quais cópias arquivar e quais campos estão em
conflito. **Nada é apagado, nunca** — arquivar é guardar a cópia fora
do caminho, e grupo quase-duplicado só entra no plano depois da sua
revisão.

## O que ele faz

- **Arquivos exatos**: mesmo SHA-256 do conteúdo (via `node:crypto`),
  mesmo que o nome seja outro — `relatorio-janeiro.txt` e
  `copia/relatorio-janeiro (2).txt` casam na hora.
- **Arquivos quase-duplicados**: similaridade de texto por Jaccard
  sobre *shingles* de 3 palavras (texto normalizado: minúsculas, sem
  acento nem pontuação), com limiar documentado de **0,60**. É o caso
  da ata v1 × v2, com duas palavras trocadas no meio.
- **Contatos exatos**: mesmo e-mail normalizado (caixa baixa, sem
  espaços) ou mesmo telefone normalizado (só dígitos, DDI 55 removido
  quando presente) — `+55 11 98765-4321` e `(11) 98765-4321` são o
  mesmo número.
- **Contatos quase-duplicados**: nome parecido, similaridade
  (máx. entre Jaccard de tokens e razão de Levenshtein sobre o nome
  normalizado) com limiar de **0,70** — *Mariana Costa Lima* ×
  *Mariana Costa*.
- **Plano de fusão seguro**: por grupo, o canônico é o conteúdo mais
  longo (arquivos) ou o cadastro mais completo, depois o nome mais
  longo (contatos); empate = primeiro da lista. As cópias são marcadas
  `arquivar` (ou `arquivar?` quando exigem revisão), os campos em
  conflito são listados e o placar fecha com **apagar 0**.
- **Privacidade nas saídas**: e-mails e telefones sempre mascarados
  (`a•••@exemplo.com`, `••••4321`); o conteúdo dos arquivos nunca é
  ecoado, só o hash curto.

## Exemplo conferido (demonstração)

`./bin/ara661 demo` roda offline sobre `exemplo/itens.json` (dados
fictícios fixos: 5 arquivos e 5 contatos) e imprime exatamente isto:

```text
ARA 661 · Detector de Duplicados — demonstração (offline, dados fictícios)
Mesa de jogo da memória: cada par de cartas iguais é um duplicado achado.

Arquivos (SHA-256 exato; quase por Jaccard de shingles ≥ 0,60):
  [A1] par EXATO — canônico: relatorio-janeiro.txt
    manter    relatorio-janeiro.txt — 160 bytes, sha256 05dc9305a977…
    arquivar  copia/relatorio-janeiro (2).txt — 160 bytes, sha256 05dc9305a977…
    por quê: SHA-256 idêntico (05dc9305a977…)
    conflito em nome: relatorio-janeiro.txt × copia/relatorio-janeiro (2).txt
  [A2] par QUASE (similaridade 0.797) — canônico: ata-reuniao-v1.txt
    manter    ata-reuniao-v1.txt — 317 bytes, sha256 2f675a003f2a…
    arquivar?  ata-reuniao-v2.txt — 317 bytes, sha256 f9a827c60b05…
    por quê: texto parecido: Jaccard de shingles 0.797 ≥ 0.6
    conflito em nome: ata-reuniao-v1.txt × ata-reuniao-v2.txt
    conflito em sha256: 2f675a003f2a × f9a827c60b05
  sem par: lista-compras.txt — 130 bytes, sha256 4aa4690eda1e…
  → 5 arquivos · 1 grupo exato · 1 quase · 1 único

Contatos (e-mail/telefone normalizados; quase por nome parecido ≥ 0,70):
  [C1] par EXATO — canônico: Ana Beatriz Souza
    manter    Ana Beatriz Souza — a•••@exemplo.com, ••••4321
    arquivar  Ana B. Souza — a•••@exemplo.com, ••••4321
    por quê: mesmo e-mail (a•••@exemplo.com) e mesmo telefone (••••4321)
    conflito em nome: Ana Beatriz Souza × Ana B. Souza
  [C2] par QUASE (similaridade 0.722) — canônico: Mariana Costa Lima
    manter    Mariana Costa Lima — m•••@exemplo.com, ••••3210
    arquivar?  Mariana Costa — m•••@exemplo.org, ••••2109
    por quê: nome parecido: similaridade 0.722 ≥ 0.7
    conflito em nome: Mariana Costa Lima × Mariana Costa
    conflito em email: m•••@exemplo.com × m•••@exemplo.org
    conflito em telefone: ••••3210 × ••••2109
  sem par: Carlos Mendes — c•••@exemplo.com, ••••1098
  → 5 contatos · 1 grupo exato · 1 quase · 1 único

Placar da mesa: 4 pares casados · manter 4 canônicos · arquivar 4 cópias (2 só após revisão) · 7 campos em conflito · apagar 0
Plano de fusão em dry-run: nada foi apagado nem alterado. Arquivar = guardar a cópia fora do caminho; grupos quase-duplicados só devem ser arquivados depois da sua revisão.
```

Placar da demonstração: **4 pares casados** (2 exatos, 2 quase),
**2 itens sem par**, 4 cópias a arquivar (2 só após revisão),
7 campos em conflito e **0 a apagar**.

## A mesa

![Print da mesa de memória do ARA 661: feltro verde, cartas com pares de símbolos e placar](assets/print.png)

A interface é uma **mesa de jogo da memória**: feltro verde com borda
de madeira, grade de cartas viradas em que cada par com o mesmo
símbolo e cor é um grupo de duplicados, carta sem par fica de costas
e o placar de madeira conta pares, exatos, quase, sem par, a arquivar
e a apagar. Clicar numa carta vira a carta; dá para virar todas ou
embaralhar a mesa. Embaixo, a folha de placar traz o plano de fusão e
um campo para colar o seu JSON e casar os pares na hora.

![Gráfico do placar da demonstração](assets/grafico.svg)

O gráfico acima é gerado pelo próprio código (`./bin/ara661 grafico`),
de forma determinística, byte a byte.

## Como rodar

Requer Node 22+ (type stripping nativo). Zero dependências, só a
biblioteca padrão.

```sh
./bin/ara661 demo                          # demonstração offline
./bin/ara661 demo --json                   # a mesma demo em JSON
./bin/ara661 detectar exemplo/itens.json   # detecta no seu arquivo
./bin/ara661 detectar itens.json --json    # resultado em JSON
./bin/ara661 grafico > assets/grafico.svg  # gráfico determinístico
./bin/ara661 serve                         # mesa em http://127.0.0.1:6610/
./bin/ara661 --version
make test                                  # suíte de testes
make check                                 # testes + gráfico (diff) + demo + exemplo
```

Formato do arquivo de entrada:

```json
{
  "arquivos": [{ "nome": "a.txt", "conteudo": "..." }],
  "contatos": [{ "nome": "Ana", "email": "ana@exemplo.com", "telefone": "+55 11 98765-4321" }]
}
```

As duas listas são opcionais; `email` e `telefone` também. O plano é
sempre dry-run: o 661 não apaga, não move e não altera nada — ele só
aponta os pares e sugere a fusão para você executar (ou não).

## API local

Servidor só em `127.0.0.1:6610`, sem CDN e sem rede externa:

| Rota | O que faz |
| --- | --- |
| `GET /` | a mesa de jogo da memória |
| `GET /api/health` | `{"ok":true,"agente":"ara661","porta":6610,...}` |
| `GET /api/demo` | resultado completo da demonstração |
| `POST /api/detectar` | corpo no formato acima → grupos, plano e placar |

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
```

21 testes cobrindo o núcleo (hash exato, similaridade de texto e de
nome, normalização de e-mail/telefone com DDI 55, escolha do
canônico, grupo misto exato+variante, máscaras, validação), a demo e
o gráfico determinísticos, o servidor em porta efêmera
(health/demo/POST/página, erros 400/404/405) e a CLI de verdade
(demo, detectar no exemplo e em arquivo temporário, grafico).

## Privacidade

Tudo roda na sua máquina: servidor apenas em `127.0.0.1`, nenhuma
chamada externa, nenhuma telemetria, zero dependências. E-mails e
telefones só aparecem mascarados nas saídas, o conteúdo dos arquivos
nunca é ecoado (só tamanho e hash curto) e o plano de fusão é
dry-run — nenhum item é apagado ou alterado pelo agente.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
