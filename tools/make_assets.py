#!/usr/bin/env python3
"""Gera assets/print.png (1280x800) e assets/demo.gif (960x600) do ARA 661.

Cena: mesa de jogo da memória — feltro verde com borda de madeira,
grade de cartas com os pares reais da demonstração (mesmo símbolo e
cor = mesmo item repetido), cartas sem par de costas e placar de
pares. No GIF, os pares vão sendo virados um a um e o placar sobe.
Só PIL + fontes DejaVu do sistema; determinístico.
"""
import os

from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
ASSETS = os.path.join(RAIZ, "assets")

SERIF_B = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"

MADEIRA = (74, 52, 33)
BORDA = (107, 68, 35)
FELTRO = (30, 92, 58)
FELTRO_ESCURO = (23, 73, 46)
CREME = (253, 248, 234)
TINTA = (43, 43, 38)
CINZA = (90, 86, 72)
VERDE_SELO = (30, 107, 58)
MARROM_SELO = (138, 90, 43)
VERMELHO_SELO = (163, 22, 33)

# (símbolo, cor, tipo, título, detalhe, selo, cor do selo) — demo real,
# na mesma ordem da página: A1, A2, único, C1, C2, único.
CARTAS = [
    ("♠", (192, 57, 43), "ARQUIVO", "relatorio-janeiro.txt",
     "160 bytes · 05dc9305a977", "★ fica", VERDE_SELO),
    ("♠", (192, 57, 43), "ARQUIVO", "copia/relatorio-janeiro (2).txt",
     "160 bytes · 05dc9305a977", "arquivar", MARROM_SELO),
    ("♥", (36, 86, 166), "ARQUIVO", "ata-reuniao-v1.txt",
     "317 bytes · 2f675a003f2a", "★ fica", VERDE_SELO),
    ("♥", (36, 86, 166), "ARQUIVO", "ata-reuniao-v2.txt",
     "317 bytes · f9a827c60b05", "arquivar?", VERMELHO_SELO),
    ("?", CINZA, "ARQUIVO", "lista-compras.txt",
     "130 bytes · 4aa4690eda1e", "sem par", CINZA),
    ("♦", (212, 130, 10), "CONTATO", "Ana Beatriz Souza",
     "a•••@exemplo.com · ••••4321", "★ fica", VERDE_SELO),
    ("♦", (212, 130, 10), "CONTATO", "Ana B. Souza",
     "a•••@exemplo.com · ••••4321", "arquivar", MARROM_SELO),
    ("♣", (106, 74, 158), "CONTATO", "Mariana Costa Lima",
     "m•••@exemplo.com · ••••3210", "★ fica", VERDE_SELO),
    ("♣", (106, 74, 158), "CONTATO", "Mariana Costa",
     "m•••@exemplo.org · ••••2109", "arquivar?", VERMELHO_SELO),
    ("?", CINZA, "CONTATO", "Carlos Mendes",
     "c•••@exemplo.com · ••••1098", "sem par", CINZA),
]
PARES = [(0, 1), (2, 3), (5, 6), (7, 8)]  # índices das cartas de cada par


def fonte(caminho, tamanho):
    return ImageFont.truetype(caminho, tamanho)


def quebrar(d, texto, fnt, largura):
    linhas, atual = [], ""
    for palavra in texto.replace("/", "/ ").split():
        teste = (atual + " " + palavra).strip()
        if d.textlength(teste, font=fnt) <= largura or not atual:
            atual = teste
        else:
            linhas.append(atual)
            atual = palavra
    if atual:
        linhas.append(atual)
    return linhas[:3]


def desenhar_carta(d, x, y, w, h, carta, virada, escala):
    simbolo, cor, tipo, titulo, detalhe, selo, cor_selo = carta
    d.rounded_rectangle([x + 3, y + 5, x + w + 3, y + h + 5], radius=int(14 * escala),
                        fill=(0, 0, 0))
    if not virada:
        d.rounded_rectangle([x, y, x + w, y + h], radius=int(14 * escala),
                            fill=(122, 46, 53), outline=CREME, width=max(2, int(3 * escala)))
        passo = int(16 * escala)
        for i in range(-h, w, passo):
            d.line([x + max(i, 0), y + max(-i, 0),
                    x + min(i + h, w), y + min(h, h + i)], fill=(140, 56, 64),
                   width=max(2, int(5 * escala)))
        # redesenha a borda por cima das listras
        d.rounded_rectangle([x, y, x + w, y + h], radius=int(14 * escala),
                            outline=CREME, width=max(2, int(3 * escala)))
        cx, cy, r = x + w // 2, y + h // 2, int(34 * escala)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=CREME,
                  width=max(2, int(2 * escala)))
        d.text((cx, cy), "?", font=fonte(SERIF_B, int(44 * escala)),
               fill=CREME, anchor="mm")
        d.text((cx, y + h + int(16 * escala)), titulo,
               font=fonte(MONO, int(12 * escala)), fill=(188, 216, 194), anchor="mm")
        return
    d.rounded_rectangle([x, y, x + w, y + h], radius=int(14 * escala),
                        fill=CREME, outline=cor, width=max(2, int(4 * escala)))
    cx = x + w // 2
    d.text((cx, y + int(38 * escala)), simbolo,
           font=fonte(SERIF_B, int(46 * escala)), fill=cor, anchor="mm")
    d.text((cx, y + int(74 * escala)), tipo,
           font=fonte(SANS, int(11 * escala)), fill=(138, 130, 114), anchor="mm")
    fnt_titulo = fonte(SANS_B, int(14 * escala))
    ly = y + int(96 * escala)
    for linha in quebrar(d, titulo, fnt_titulo, w - int(16 * escala)):
        d.text((cx, ly), linha, font=fnt_titulo, fill=TINTA, anchor="mm")
        ly += int(18 * escala)
    fnt_det = fonte(MONO, int(10.5 * escala))
    for linha in quebrar(d, detalhe, fnt_det, w - int(12 * escala)):
        d.text((cx, y + h - int(52 * escala)), linha, font=fnt_det,
               fill=CINZA, anchor="mm")
        break
    fnt_selo = fonte(SANS_B, int(13 * escala))
    largura_selo = d.textlength(selo, font=fnt_selo) + int(22 * escala)
    sy = y + h - int(30 * escala)
    d.rounded_rectangle([cx - largura_selo / 2, sy - int(12 * escala),
                         cx + largura_selo / 2, sy + int(12 * escala)],
                        radius=int(12 * escala), outline=cor_selo,
                        width=max(1, int(2 * escala)))
    d.text((cx, sy), selo, font=fnt_selo, fill=cor_selo, anchor="mm")


def cena(w, h, viradas, pares_casados):
    escala = w / 1280
    img = Image.new("RGB", (w, h), MADEIRA)
    d = ImageDraw.Draw(img)
    for x in range(0, w, int(110 * escala) + 1):
        d.line([x, 0, x, h], fill=(69, 48, 30), width=2)
    d.text((w // 2, int(42 * escala)), "ARA 661 · Detector de Duplicados",
           font=fonte(SERIF_B, int(34 * escala)), fill=CREME, anchor="mm")
    d.text((w // 2, int(76 * escala)),
           "mesa de jogo da memória — mesmo símbolo e cor, mesmo item repetido",
           font=fonte(SERIF, int(17 * escala)), fill=(217, 201, 163), anchor="mm")
    # placar
    fichas = [(str(pares_casados), "PARES CASADOS"), ("2", "EXATOS"), ("2", "QUASE"),
              ("2", "SEM PAR"), ("4", "A ARQUIVAR"), ("0", "A APAGAR")]
    fw, fh, gap = int(150 * escala), int(62 * escala), int(12 * escala)
    x0 = (w - (len(fichas) * fw + (len(fichas) - 1) * gap)) // 2
    for i, (valor, rotulo) in enumerate(fichas):
        x = x0 + i * (fw + gap)
        y = int(96 * escala)
        d.rounded_rectangle([x, y, x + fw, y + fh], radius=int(10 * escala),
                            fill=(46, 32, 19), outline=BORDA, width=max(2, int(2 * escala)))
        d.text((x + fw // 2, y + int(24 * escala)), valor,
               font=fonte(SERIF_B, int(28 * escala)), fill=(247, 232, 176), anchor="mm")
        d.text((x + fw // 2, y + int(49 * escala)), rotulo,
               font=fonte(SANS, int(11 * escala)), fill=(217, 201, 163), anchor="mm")
    # mesa de feltro
    mx, my = int(56 * escala), int(182 * escala)
    mw, mh = w - 2 * mx, h - my - int(34 * escala)
    d.rounded_rectangle([mx, my, mx + mw, my + mh], radius=int(46 * escala),
                        fill=FELTRO, outline=BORDA, width=max(4, int(14 * escala)))
    d.rounded_rectangle([mx + int(16 * escala), my + int(16 * escala),
                         mx + mw - int(16 * escala), my + mh - int(16 * escala)],
                        radius=int(36 * escala), outline=FELTRO_ESCURO,
                        width=max(2, int(3 * escala)))
    # grade 5 x 2 de cartas
    colunas, linhas = 5, 2
    cw = int(196 * escala)
    ch = int(232 * escala)
    gx = (mw - colunas * cw) // (colunas + 1)
    gy = int(30 * escala)
    for i, carta in enumerate(CARTAS):
        col, lin = i % colunas, i // colunas
        x = mx + gx + col * (cw + gx)
        y = my + gy + lin * (ch + int(42 * escala))
        desenhar_carta(d, x, y, cw, ch, carta, i in viradas, escala)
    return img


def main():
    os.makedirs(ASSETS, exist_ok=True)
    todas = set(range(len(CARTAS))) - {4, 9}  # únicos ficam de costas
    print_img = cena(1280, 800, todas, 4)
    print_img.save(os.path.join(ASSETS, "print.png"))

    quadros, duracoes = [], []
    viradas = set()
    quadros.append(cena(960, 600, set(viradas), 0))
    duracoes.append(700)
    for n, par in enumerate(PARES, start=1):
        viradas.update(par)
        quadros.append(cena(960, 600, set(viradas), n))
        duracoes.append(800)
    quadros.append(cena(960, 600, todas, 4))
    duracoes.append(1400)
    quadros[0].save(os.path.join(ASSETS, "demo.gif"), save_all=True,
                    append_images=quadros[1:], duration=duracoes, loop=0)
    print("assets gerados: print.png (1280x800), demo.gif "
          f"({len(quadros)} quadros, 960x600)")


if __name__ == "__main__":
    main()
