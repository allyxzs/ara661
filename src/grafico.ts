// grafico.ts — SVG determinístico gerado pelo próprio código a
// partir da demo: pares casados por frente e o placar do plano,
// desenhado como fichas sobre o feltro da mesa de memória.

import { executarDemo } from "./demo.ts";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function gerarGrafico(): string {
  const { resultado } = executarDemo();
  const a = resultado.arquivos.estatisticas;
  const c = resultado.contatos.estatisticas;
  const p = resultado.plano;
  const barras: Array<[string, number, string]> = [
    ["arquivos exatos (SHA-256)", a.gruposExatos, "#c0392b"],
    ["arquivos quase (shingles)", a.gruposQuase, "#d4820a"],
    ["contatos exatos (e-mail/fone)", c.gruposExatos, "#2456a6"],
    ["contatos quase (nome)", c.gruposQuase, "#6a4a9e"],
    ["sem par (únicos)", a.unicos + c.unicos, "#7d8b74"],
    ["cópias a arquivar", p.arquivar, "#8a6d2c"],
  ];
  const max = Math.max(...barras.map((b) => b[1]), 1);
  const L = 760;
  const alturaBarra = 36;
  const topo = 96;
  const H = topo + barras.length * alturaBarra + 88;
  const x0 = 252;
  const larguraMax = 380;
  const partes: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}" viewBox="0 0 ${L} ${H}" role="img">`,
    `<rect width="${L}" height="${H}" fill="#1e5c3a"/>`,
    `<rect x="10" y="10" width="${L - 20}" height="${H - 20}" rx="18" fill="none" stroke="#8a5a2b" stroke-width="10"/>`,
    `<text x="36" y="46" font-family="Georgia, serif" font-size="24" fill="#f4ecd8">ARA 661 · placar da mesa de memória</text>`,
    `<text x="36" y="70" font-family="monospace" font-size="13" fill="#cfe3d2">${esc(`${p.grupos} pares casados · manter ${p.manter} · arquivar ${p.arquivar} (${p.arquivarAposRevisao} após revisão) · apagar ${p.apagar}`)}</text>`,
  ];
  barras.forEach(([rotulo, valor, cor], i) => {
    const y = topo + i * alturaBarra;
    const w = Math.round((valor / max) * larguraMax);
    partes.push(
      `<text x="${x0 - 12}" y="${y + 17}" text-anchor="end" font-family="monospace" font-size="13" fill="#f4ecd8">${esc(rotulo)}</text>`,
      `<rect x="${x0}" y="${y}" width="${Math.max(w, 2)}" height="22" rx="4" fill="${cor}" stroke="#f4ecd8" stroke-width="1"/>`,
      `<text x="${x0 + Math.max(w, 2) + 10}" y="${y + 17}" font-family="monospace" font-size="13" fill="#f4ecd8">${valor}</text>`,
    );
  });
  const yRodape = topo + barras.length * alturaBarra + 36;
  partes.push(
    `<text x="36" y="${yRodape}" font-family="monospace" font-size="13" fill="#cfe3d2">${esc(`arquivos: ${a.total} (${a.unicos} único) · contatos: ${c.total} (${c.unicos} único) · ${p.conflitos} campos em conflito`)}</text>`,
    `<text x="36" y="${yRodape + 22}" font-family="monospace" font-size="13" fill="#cfe3d2">dry-run: nada apagado · limiares 0,60 (texto) e 0,70 (nome) · offline</text>`,
    "</svg>",
  );
  return partes.join("\n") + "\n";
}
