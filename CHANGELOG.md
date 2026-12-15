# Changelog

## 1.0.0 — 2026-12-15

- Lançamento do ARA 661 Detector de Duplicados: arquivos e contatos
  repetidos encontrados e fundidos do jeito local e privado, em
  TypeScript (Node 22+, só stdlib, zero dependências).
- Arquivos: duplicado exato por SHA-256 do conteúdo e
  quase-duplicado por similaridade de Jaccard sobre shingles de
  3 palavras (limiar 0,60). Contatos: exato por e-mail/telefone
  normalizados (caixa baixa; só dígitos, sem o DDI 55) e quase por
  nome parecido (Jaccard de tokens × Levenshtein, limiar 0,70).
- Plano de fusão em dry-run: canônico por grupo (conteúdo mais longo;
  cadastro mais completo), cópias marcadas para arquivar — nunca
  apagar —, quase-duplicados só após revisão e campos em conflito
  listados. E-mails e telefones sempre mascarados nas saídas.
- Interface-objeto: mesa de jogo da memória com feltro verde, grade
  de cartas viradas (mesmo símbolo e cor = mesmo item repetido),
  cartas sem par de costas e placar de pares. Servidor só em
  `127.0.0.1:6610`, com API JSON (`/api/health`, `/api/demo`,
  `POST /api/detectar`).
- CLI com `demo` determinística offline, `detectar <itens.json>`,
  `grafico`, `serve`, `--version` e `--help`.
