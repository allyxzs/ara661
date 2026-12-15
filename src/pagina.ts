// pagina.ts — UI-objeto do ARA 661: mesa de jogo da memória.
// Feltro verde com borda de madeira, grade de cartas viradas: cada
// par casado (mesmo símbolo e cor) é um grupo de duplicados, carta
// sem par fica de costas, e o placar de madeira conta os pares.
// Clicar numa carta vira a carta; "embaralhar" mistura a mesa.
// HTML/CSS/JS inline, sem CDN, sem fonte externa.

import type { Demo } from "./demo.ts";
import type { Grupo, ItemArquivo, ItemContato } from "./duplicados.ts";

const SIMBOLOS = ["♠", "♥", "♦", "♣", "★", "●", "▲", "■", "✿", "☀"];
const CORES = [
  "#c0392b", "#2456a6", "#d4820a", "#6a4a9e", "#0e7c6b",
  "#a3165e", "#4a7c2e", "#8a5a2b", "#2e6f8e", "#7a3b2e",
];

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface Carta {
  simbolo: string;
  cor: string;
  frente: string;
  titulo: string;
  detalhe: string;
  selo: string;
  seloClasse: string;
  virada: boolean;
}

function cartasDaDemo(demo: Demo): Carta[] {
  const cartas: Carta[] = [];
  let par = 0;
  const adicionar = <T extends ItemArquivo | ItemContato>(
    grupos: Grupo<T>[],
    unicos: T[],
    frente: string,
    detalhe: (item: T) => string,
  ) => {
    for (const grupo of grupos) {
      const simbolo = SIMBOLOS[par % SIMBOLOS.length];
      const cor = CORES[par % CORES.length];
      par++;
      for (const item of grupo.itens) {
        const acao = grupo.acoes.find((a) => a.indice === item.indice)!;
        cartas.push({
          simbolo,
          cor,
          frente,
          titulo: item.nome,
          detalhe: detalhe(item),
          selo:
            acao.acao === "manter"
              ? "★ fica (canônico)"
              : acao.exigeRevisao
                ? "arquivar? revisar"
                : "arquivar cópia",
          seloClasse: acao.acao === "manter" ? "fica" : acao.exigeRevisao ? "revisar" : "arquivar",
          virada: true,
        });
      }
    }
    for (const item of unicos) {
      cartas.push({
        simbolo: "?",
        cor: "#5a5648",
        frente,
        titulo: item.nome,
        detalhe: detalhe(item),
        selo: "sem par",
        seloClasse: "sempar",
        virada: false,
      });
    }
  };
  adicionar(
    demo.resultado.arquivos.grupos,
    demo.resultado.arquivos.unicos,
    "arquivo",
    (i) => `${i.tamanhoBytes} bytes · sha256 ${i.hashCurto}…`,
  );
  adicionar(
    demo.resultado.contatos.grupos,
    demo.resultado.contatos.unicos,
    "contato",
    (i) => `${i.emailMascarado || "sem e-mail"} · ${i.telefoneMascarado || "sem telefone"}`,
  );
  return cartas;
}

function cartaHtml(carta: Carta): string {
  return `<button type="button" class="carta${carta.virada ? " virada" : ""}" style="--cor:${carta.cor}" aria-label="${esc(carta.titulo)}">
    <span class="face costas"><span class="padrao">${esc(carta.simbolo)}</span></span>
    <span class="face frente">
      <span class="simbolo">${esc(carta.simbolo)}</span>
      <span class="tipo">${esc(carta.frente)}</span>
      <span class="titulo">${esc(carta.titulo)}</span>
      <span class="detalhe">${esc(carta.detalhe)}</span>
      <span class="selo ${carta.seloClasse}">${esc(carta.selo)}</span>
    </span>
  </button>`;
}

export function paginaHtml(demo: Demo): string {
  const r = demo.resultado;
  const p = r.plano;
  const cartas = cartasDaDemo(demo).map(cartaHtml).join("\n");
  const folha = [...r.arquivos.grupos, ...r.contatos.grupos]
    .map((g) => {
      const tipo = g.tipo === "exato" ? "exato" : `quase · similaridade ${g.similaridade}`;
      const conflitos = g.conflitos
        .map((c) => `<li>conflito em <b>${esc(c.campo)}</b>: ${c.valores.map(esc).join(" × ")}</li>`)
        .join("");
      const porque = g.pares.map((par) => `<li>${esc(par.motivo)}</li>`).join("");
      return `<div class="linha-plano"><b>[${g.id}] ${tipo}</b> — fica <b>${esc(g.canonico.nome)}</b>,
        arquiva ${g.acoes.filter((a) => a.acao === "arquivar").map((a) => esc(a.nome)).join(", ")}
        <ul>${porque}${conflitos}</ul></div>`;
    })
    .join("\n");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 661 · Detector de Duplicados</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; padding:24px 14px 48px; color:#f4ecd8;
    font-family: Georgia, "Times New Roman", serif;
    background: repeating-linear-gradient(90deg,#4a3421 0 110px,#45301e 110px 220px); }
  .sala { max-width:1020px; margin:0 auto; }
  .placa { text-align:center; margin-bottom:14px; }
  .placa h1 { margin:0; font-size:30px; font-weight:normal; letter-spacing:.03em; }
  .placa p { margin:5px 0 0; font-style:italic; color:#d9c9a3; }
  .placar { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin:14px 0; }
  .ficha { background:#2e2013; border:2px solid #8a5a2b; border-radius:8px;
    padding:8px 16px; text-align:center; min-width:118px;
    box-shadow: inset 0 0 0 2px rgba(244,236,216,.12); }
  .ficha b { display:block; font-size:26px; color:#f7e8b0; }
  .ficha span { font-size:12px; letter-spacing:.08em; text-transform:uppercase; color:#d9c9a3; }
  .mesa { background:
      radial-gradient(ellipse at 50% 40%, #247a4a 0%, #1e5c3a 62%, #17492e 100%);
    border:14px solid #6b4423; border-radius:42px; padding:26px 22px 30px;
    box-shadow: inset 0 0 60px rgba(0,0,0,.45), 0 16px 34px rgba(0,0,0,.5); }
  .mesa h2 { margin:0 0 4px; text-align:center; font-weight:normal; font-size:19px;
    letter-spacing:.14em; color:#e9f2df; }
  .mesa .regra { text-align:center; font-style:italic; color:#bcd8c2; margin:0 0 18px; font-size:14px; }
  .grade { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:14px; }
  .carta { position:relative; height:196px; border:0; padding:0; background:transparent;
    cursor:pointer; perspective:700px; font-family:inherit; }
  .face { position:absolute; inset:0; border-radius:12px; display:flex; flex-direction:column;
    align-items:center; justify-content:center; gap:5px; padding:12px 10px; text-align:center;
    backface-visibility:hidden; transition:transform .45s ease;
    box-shadow:0 5px 12px rgba(0,0,0,.4); }
  .costas { transform:rotateY(0deg); border:3px solid #f4ecd8;
    background: repeating-linear-gradient(45deg,#7a2e35 0 12px,#8c3840 12px 24px); }
  .costas .padrao { font-size:52px; color:rgba(244,236,216,.85);
    border:2px solid rgba(244,236,216,.6); border-radius:50%; width:84px; height:84px;
    display:flex; align-items:center; justify-content:center; }
  .frente { transform:rotateY(180deg); background:#fdf8ea; color:#2b2b26;
    border:3px solid var(--cor); }
  .carta.virada .costas { transform:rotateY(-180deg); }
  .carta.virada .frente { transform:rotateY(0deg); }
  .simbolo { font-size:40px; line-height:1; color:var(--cor); }
  .tipo { font-size:11px; letter-spacing:.22em; text-transform:uppercase; color:#8a8272; }
  .titulo { font-size:14.5px; font-weight:bold; overflow-wrap:anywhere; }
  .detalhe { font-family:ui-monospace, Menlo, monospace; font-size:11px; color:#5a5648;
    overflow-wrap:anywhere; }
  .selo { margin-top:4px; font-size:12px; padding:2px 10px; border-radius:20px;
    border:1.5px solid currentColor; }
  .selo.fica { color:#1e6b3a; background:#e2f0e2; }
  .selo.arquivar { color:#8a5a2b; background:#f6ead2; }
  .selo.revisar { color:#a31621; background:#f9e2e0; }
  .selo.sempar { color:#5a5648; background:#ece8da; }
  .controles { display:flex; gap:10px; justify-content:center; margin:18px 0 0; flex-wrap:wrap; }
  .controles button { font-family:inherit; font-size:15px; padding:8px 20px; cursor:pointer;
    border-radius:24px; border:2px solid #8a5a2b; background:#f4ecd8; color:#3a2a16; }
  .controles button:hover { background:#f7e8b0; }
  .folha { background:#fbf3dd; color:#2b2b26; border-radius:4px; margin-top:22px;
    padding:20px 26px 22px; box-shadow:0 10px 24px rgba(0,0,0,.45);
    background-image:repeating-linear-gradient(#fbf3dd 0 27px,#e7dcbc 27px 28px); }
  .folha h2 { margin:0 0 8px; font-size:20px; font-weight:normal; }
  .folha p { margin:6px 0; }
  .linha-plano { margin:10px 0; line-height:1.45; }
  .linha-plano ul { margin:3px 0 0 18px; padding:0; color:#5a4a2e; font-size:14px; }
  textarea { width:100%; min-height:110px; font-family:ui-monospace, Menlo, monospace;
    font-size:13px; padding:10px; border:1.5px solid #b3a071; border-radius:4px;
    background:#fffdf4; color:#2b2b26; }
  .folha button { font-family:inherit; font-size:15px; padding:8px 20px; margin-top:10px;
    cursor:pointer; border-radius:24px; border:2px solid #1e5c3a; background:#1e5c3a; color:#f4ecd8; }
  pre#saida { white-space:pre-wrap; font-size:13px; background:#2e2013; color:#f4ecd8;
    border-radius:6px; padding:14px 16px; display:none; }
  .rodape { text-align:center; color:#c9b98f; font-style:italic; margin-top:20px; font-size:14px; }
</style>
</head>
<body>
<div class="sala">
  <div class="placa">
    <h1>ARA 661 · Detector de Duplicados</h1>
    <p>arquivos e contatos repetidos encontrados e fundidos — mesa de jogo da memória, nada sai desta máquina</p>
  </div>
  <div class="placar" aria-label="placar de pares">
    <div class="ficha"><b>${p.grupos}</b><span>pares casados</span></div>
    <div class="ficha"><b>${r.arquivos.estatisticas.gruposExatos + r.contatos.estatisticas.gruposExatos}</b><span>exatos</span></div>
    <div class="ficha"><b>${r.arquivos.estatisticas.gruposQuase + r.contatos.estatisticas.gruposQuase}</b><span>quase</span></div>
    <div class="ficha"><b>${r.arquivos.estatisticas.unicos + r.contatos.estatisticas.unicos}</b><span>sem par</span></div>
    <div class="ficha"><b>${p.arquivar}</b><span>a arquivar</span></div>
    <div class="ficha"><b>${p.apagar}</b><span>a apagar</span></div>
  </div>
  <div class="mesa">
    <h2>MESA DA MEMÓRIA</h2>
    <p class="regra">cartas com o mesmo símbolo e cor são o mesmo item repetido · clique para virar uma carta · carta de costas não tem par</p>
    <div class="grade" id="grade">
${cartas}
    </div>
    <div class="controles">
      <button type="button" id="virar">virar todas</button>
      <button type="button" id="embaralhar">embaralhar a mesa</button>
    </div>
  </div>
  <div class="folha">
    <h2>Folha de placar — plano de fusão (dry-run)</h2>
    <p>${esc(r.aviso)}</p>
    ${folha}
    <h2 style="margin-top:22px">Nova rodada com os seus itens</h2>
    <p>Cole um JSON <code>{"arquivos":[{"nome":"...","conteudo":"..."}],"contatos":[{"nome":"...","email":"...","telefone":"..."}]}</code>
    e aperte o botão. O cálculo roda aqui mesmo, em 127.0.0.1; e-mails e telefones voltam mascarados.</p>
    <textarea id="entrada" spellcheck="false" placeholder='{"arquivos":[{"nome":"a.txt","conteudo":"texto"}],"contatos":[]}'></textarea>
    <button type="button" id="detectar">casar os pares</button>
    <pre id="saida"></pre>
  </div>
  <p class="rodape">exatos por SHA-256 e por e-mail/telefone normalizados · quase por similaridade (texto ≥ 0,60, nome ≥ 0,70) · arquivar nunca é apagar</p>
</div>
<script>
  var grade = document.getElementById("grade");
  grade.addEventListener("click", function (ev) {
    var carta = ev.target.closest(".carta");
    if (carta) carta.classList.toggle("virada");
  });
  document.getElementById("virar").addEventListener("click", function () {
    var cartas = grade.querySelectorAll(".carta");
    var algumaFechada = Array.prototype.some.call(cartas, function (c) {
      return !c.classList.contains("virada");
    });
    cartas.forEach(function (c) { c.classList.toggle("virada", algumaFechada); });
  });
  document.getElementById("embaralhar").addEventListener("click", function () {
    var cartas = Array.prototype.slice.call(grade.children);
    for (var i = cartas.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = cartas[i]; cartas[i] = cartas[j]; cartas[j] = t;
    }
    cartas.forEach(function (c) { grade.appendChild(c); });
  });
  document.getElementById("detectar").addEventListener("click", function () {
    var saida = document.getElementById("saida");
    var texto = document.getElementById("entrada").value;
    var corpo;
    try { corpo = JSON.parse(texto); } catch (e) {
      saida.style.display = "block";
      saida.textContent = "JSON inválido: " + e.message;
      return;
    }
    fetch("/api/detectar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corpo)
    }).then(function (r) { return r.json(); }).then(function (dados) {
      saida.style.display = "block";
      saida.textContent = JSON.stringify(dados, null, 2);
    }).catch(function (e) {
      saida.style.display = "block";
      saida.textContent = "erro: " + e.message;
    });
  });
</script>
</body>
</html>
`;
}
