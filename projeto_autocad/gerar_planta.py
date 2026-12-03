"""
Gera o projeto em DXF (AutoCAD R2018) a partir dos dois croquis.
Unidades do modelo: milímetros. Folhas em paper space (A3 paisagem), escala 1:75 e 1:150.
As medidas são ESTIMADAS a partir das proporções dos croquis.
"""
import math, os
import ezdxf
from ezdxf.enums import TextEntityAlignment
from ezdxf.addons.drawing import RenderContext, Frontend
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
import matplotlib.pyplot as plt

OUT = os.path.dirname(os.path.abspath(__file__))
DXF_PATH = os.path.join(OUT, "planta_salas.dxf")

doc = ezdxf.new("R2018", setup=True)
doc.units = ezdxf.units.MM
msp = doc.modelspace()

LAYERS = {
    "A-WALL": (8, "CONTINUOUS"),
    "A-DOOR": (30, "CONTINUOUS"),
    "A-GLAZ": (4, "CONTINUOUS"),
    "A-FURN": (9, "CONTINUOUS"),
    "A-PROP": (6, "DASHED"),
    "A-ANNO-DIMS": (5, "CONTINUOUS"),
    "A-ANNO-TEXT": (7, "CONTINUOUS"),
    "A-ANNO-SYMB": (7, "CONTINUOUS"),
    "SEG-DISP": (3, "CONTINUOUS"),
    "SEG-SENSOR": (1, "CONTINUOUS"),
    "TITULO": (7, "CONTINUOUS"),
}
for name, (color, lt) in LAYERS.items():
    doc.layers.add(name, color=color, linetype=lt)


# ---------- helpers de desenho (modelo, mm) ----------
def poche_rect(x0, y0, x1, y1, layer="A-WALL", color=8):
    if abs(x1 - x0) < 1 or abs(y1 - y0) < 1:
        return
    h = msp.add_hatch(color=color, dxfattribs={"layer": layer})
    h.set_solid_fill()
    h.paths.add_polyline_path([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], is_closed=True)


def wall(x0, y0, x1, y1, t, gaps=()):
    """Parede ortogonal (eixo) com vãos. gaps = [(a, b)] na coordenada do eixo."""
    if y0 == y1:
        a0, a1 = sorted((x0, x1)); c = y0
        def rect(s, e): poche_rect(s, c - t / 2, e, c + t / 2)
    else:
        a0, a1 = sorted((y0, y1)); c = x0
        def rect(s, e): poche_rect(c - t / 2, s, c + t / 2, e)
    pos = a0
    for ga, gb in sorted(gaps):
        if ga > pos:
            rect(pos, min(ga, a1))
        pos = max(pos, gb)
        if pos >= a1:
            break
    if pos < a1:
        rect(pos, a1)


def win(x0, y0, x1, y1, t):
    """Janela: três linhas no meio da espessura da parede (o vão já foi aberto em wall)."""
    if y0 == y1:
        for dy in (-t / 2, 0, t / 2):
            msp.add_line((x0, y0 + dy), (x1, y1 + dy), dxfattribs={"layer": "A-GLAZ"})
    else:
        for dx in (-t / 2, 0, t / 2):
            msp.add_line((x0 + dx, y0), (x1 + dx, y1), dxfattribs={"layer": "A-GLAZ"})


def door(hx, hy, ax, ay, sx, sy, w):
    """Porta de giro: dobradiça (hx,hy); (ax,ay) direção da parede; (sx,sy) lado de abertura."""
    hinge = (hx, hy)
    msp.add_line(hinge, (hx + sx * w, hy + sy * w), dxfattribs={"layer": "A-DOOR"})
    a0 = math.degrees(math.atan2(ay, ax)) % 360
    a1 = math.degrees(math.atan2(sy, sx)) % 360
    start = a0 if (a1 - a0) % 360 == 90 else a1
    msp.add_arc(hinge, w, start, start + 90, dxfattribs={"layer": "A-DOOR"})


def rect(x0, y0, x1, y1, layer="A-FURN"):
    msp.add_lwpolyline([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], close=True,
                       dxfattribs={"layer": layer})


def label(x, y, s, h, layer="A-ANNO-TEXT"):
    t = msp.add_text(s, dxfattribs={"height": h, "layer": layer})
    t.set_placement((x, y), align=TextEntityAlignment.MIDDLE_CENTER)


def disc(cx, cy, r, color, layer):
    pts = [(cx + r * math.cos(a), cy + r * math.sin(a))
           for a in [i * 2 * math.pi / 24 for i in range(24)]]
    h = msp.add_hatch(color=color, dxfattribs={"layer": layer})
    h.set_solid_fill()
    h.paths.add_polyline_path(pts, is_closed=True)
    msp.add_circle((cx, cy), r, dxfattribs={"layer": layer})


def dim_h(x0, x1, y, off, style):
    msp.add_linear_dim(base=((x0 + x1) / 2, y + off), p1=(x0, y), p2=(x1, y), angle=0,
                       dimstyle=style, dxfattribs={"layer": "A-ANNO-DIMS"}).render()


def dim_v(x, y0, y1, off, style):
    msp.add_linear_dim(base=(x + off, (y0 + y1) / 2), p1=(x, y0), p2=(x, y1), angle=90,
                       dimstyle=style, dxfattribs={"layer": "A-ANNO-DIMS"}).render()


def make_dimstyle(name, S):
    doc.dimstyles.new(name, dxfattribs={
        "dimtxt": 3.0 * S, "dimtsz": 1.8 * S, "dimexe": 1.0 * S, "dimexo": 0.8 * S,
        "dimgap": 0.6 * S, "dimdec": 0, "dimtad": 1,
        "dimclrd": 5, "dimclre": 5, "dimclrt": 5,
    })


# =====================================================================
# FOLHA 1 – Sala de treinamento, guarita, vestiários e escada  (1:75)
# Coordenadas: origem no canto inferior esquerdo do bloco principal
# =====================================================================
S1 = 75
EXT, INT = 250, 150
make_dimstyle("ARQ75", S1)

# envoltória
wall(0, 0, 0, 9000, EXT)
wall(0, 0, 18000, 0, EXT, gaps=[(6400, 7300), (7600, 8200), (10500, 11500)])
wall(0, 9000, 18000, 9000, EXT, gaps=[(10000, 15500)])
wall(18000, 0, 18000, 9000, EXT)
win(7600, 0, 8200, 0, EXT)
win(10000, 9000, 15500, 9000, EXT)

# vestiários | circulação
wall(5500, 0, 5500, 9000, INT, gaps=[(3500, 4300), (5000, 5800)])
wall(0, 4500, 5500, 4500, INT)
# guarita
wall(5500, 3000, 8500, 3000, INT, gaps=[(6000, 6900)])
# circulação | escada
wall(5500, 6000, 8500, 6000, INT, gaps=[(6600, 7800)])
# circulação | sala de treinamento
wall(8500, 0, 8500, 9000, INT, gaps=[(3900, 4800)])

# portas
door(6400, 0, 1, 0, 0, 1, 900)      # guarita – acesso externo
door(10500, 0, 1, 0, 0, 1, 1000)    # acesso principal sala de treinamento
door(5500, 3500, 0, 1, -1, 0, 800)  # vestiário 01
door(5500, 5000, 0, 1, -1, 0, 800)  # vestiário 02
door(6000, 3000, 1, 0, 0, -1, 900)  # guarita – circulação
door(8500, 3900, 0, 1, 1, 0, 900)   # circulação – sala

# mobiliário: vestiários (armários, bancos)
for i in range(9):
    rect(300 + i * 540, 200, 750 + i * 540, 700)
    rect(300 + i * 540, 8300, 750 + i * 540, 8800)
rect(1000, 2400, 4500, 2700)
rect(1000, 6200, 4500, 6500)

# guarita
rect(5900, 1600, 8100, 1900)

# escada (degraus e sentido de subida)
rect(5800, 6200, 8200, 8800)
for i in range(1, 10):
    y = 6200 + i * 260
    msp.add_line((5800, y), (8200, y), dxfattribs={"layer": "A-FURN"})
msp.add_line((7000, 6400), (7000, 8600), dxfattribs={"layer": "A-FURN"})

# sala de treinamento: mesas, mesa do instrutor, tela
for cx in (9200, 11800, 14400):
    for cy in (1000, 3500, 6000):
        rect(cx, cy, cx + 2400, cy + 800)
rect(16000, 7600, 17500, 8200)
rect(17700, 2000, 17850, 7000)

# ampliação prevista (tracejado, conforme croqui)
msp.add_lwpolyline([(18000, 0), (22000, 0), (22000, 9000), (18000, 9000)], close=True,
                   dxfattribs={"layer": "A-PROP", "linetype": "DASHED", "ltscale": 200})

# textos de ambiente
TX1 = 3.0 * S1
label(2750, 1400, "VESTIÁRIO 01", TX1)
label(2750, 7000, "VESTIÁRIO 02", TX1)
label(7000, 2450, "GUARITA", TX1)
label(7000, 4500, "CIRCULAÇÃO", TX1)
label(7000, 7500, "ESCADA", TX1)
label(13250, 8550, "SALA DE TREINAMENTO", TX1)
label(20000, 4500, "EXPANSÃO PREVISTA", TX1, layer="A-PROP")

# cotas (estimadas)
dim_h(0, 5500, 0, -1000, "ARQ75")
dim_h(5500, 8500, 0, -1000, "ARQ75")
dim_h(8500, 18000, 0, -1000, "ARQ75")
dim_h(0, 18000, 0, -2000, "ARQ75")
dim_h(8500, 18000, 9000, 1000, "ARQ75")
dim_v(0, 0, 4500, -1000, "ARQ75")
dim_v(0, 4500, 9000, -1000, "ARQ75")
dim_v(0, 0, 9000, -2000, "ARQ75")


# =====================================================================
# FOLHA 2 – Escritórios, sala de reunião, copa e depósito  (1:150)
# Coordenadas do croqui em pixels, convertidas para mm (24 mm/px),
# origem deslocada em X = 40000 mm para não sobrepor a folha 1.
# =====================================================================
S2 = 150
K = 24.0
make_dimstyle("ARQ150", S2)


def tx(px): return 40000 + (px - 125) * K
def ty(py): return (1575 - py) * K


def W2(x0, y0, x1, y1, t_px, gaps_px=()):
    t = t_px * K
    if y0 == y1:
        wall(tx(x0), ty(y0), tx(x1), ty(y1), t, gaps=[(tx(a), tx(b)) for a, b in gaps_px])
    else:
        wall(tx(x0), ty(y0), tx(x1), ty(y1), t, gaps=[(ty(b), ty(a)) for a, b in gaps_px])


def WIN2(x0, y0, x1, y1, t_px):
    t = t_px * K
    if y0 == y1:
        win(tx(x0), ty(y0), tx(x1), ty(y1), t)
    else:
        win(tx(x0), ty(y0), tx(x1), ty(y1), t)


def DOOR2(hx, hy, ax, ay, sx, sy, w_px):
    # converte vetores do croqui (y cresce para baixo) para mm (y cresce para cima)
    door(tx(hx), ty(hy), ax, -ay, sx, -sy, w_px * K)


EXT2, INT2 = 10, 5

# --- bloco superior: escritórios ---
W2(140, 440, 300, 440, EXT2)                       # WCs – topo
W2(140, 440, 140, 1055, EXT2)                      # fachada esquerda
W2(300, 440, 300, 625, EXT2)
W2(300, 625, 755, 625, EXT2, gaps_px=[(560, 660)]) # fachada superior (janela)
WIN2(560, 625, 660, 625, EXT2)
W2(755, 625, 755, 855, EXT2)
W2(715, 855, 755, 855, EXT2)
W2(715, 855, 715, 1055, EXT2)
W2(140, 1055, 715, 1055, EXT2, gaps_px=[(600, 650)])  # fachada inferior (entrada)
DOOR2(600, 1055, 1, 0, 0, -1, 50)

W2(215, 440, 215, 615, INT2)                       # divisória dos WCs
W2(140, 645, 300, 645, INT2)
W2(185, 645, 185, 735, INT2)                       # WC pequeno
W2(185, 735, 295, 735, INT2)
W2(295, 625, 295, 1055, INT2, gaps_px=[(950, 1000)])
DOOR2(295, 1000, 0, -1, 1, 0, 50)                  # reunião – escritório inferior
W2(295, 735, 460, 735, INT2)                       # WC
W2(460, 625, 460, 735, INT2)
W2(295, 880, 455, 880, INT2)                       # escritório central
W2(455, 735, 455, 880, INT2)
W2(478, 668, 512, 668, INT2)                       # rack / central
W2(478, 668, 478, 718, INT2)
W2(512, 668, 512, 718, INT2)
W2(478, 718, 512, 718, INT2)
W2(525, 690, 525, 805, INT2)                       # hall
W2(585, 805, 715, 805, INT2)
W2(585, 805, 585, 1055, INT2)
W2(295, 935, 585, 935, INT2)
W2(140, 935, 295, 935, INT2)

# treads da escada (lado direito superior)
for i in range(1, 6):
    py = 745 + i * 22
    msp.add_line((tx(715), ty(py)), (tx(755), ty(py)), dxfattribs={"layer": "A-FURN"})

# --- bloco inferior: copa, depósito, arquivo, escada ---
W2(125, 1180, 668, 1180, EXT2)
W2(125, 1180, 125, 1570, EXT2)
W2(125, 1570, 310, 1570, EXT2)
W2(310, 1570, 310, 1530, EXT2)
W2(310, 1530, 668, 1530, EXT2, gaps_px=[(420, 470)])
DOOR2(420, 1530, 1, 0, 0, -1, 50)
W2(668, 1180, 668, 1530, EXT2)
# escada externa (lado direito)
W2(668, 1160, 718, 1160, EXT2)
W2(718, 1160, 718, 1290, EXT2)
W2(668, 1290, 718, 1290, EXT2)
for i in range(1, 6):
    py = 1160 + i * 26
    msp.add_line((tx(668), ty(py)), (tx(718), ty(py)), dxfattribs={"layer": "A-FURN"})

W2(385, 1180, 385, 1300, INT2)                     # depósito
W2(530, 1165, 530, 1300, INT2)                     # depósito | arquivo/RH
W2(385, 1300, 530, 1300, INT2, gaps_px=[(430, 470)])
DOOR2(430, 1300, 1, 0, 0, -1, 40)
W2(530, 1300, 668, 1300, INT2)
W2(545, 1415, 668, 1415, INT2, gaps_px=[(590, 630)])  # sala ESC
DOOR2(590, 1415, 1, 0, 0, 1, 40)
W2(545, 1415, 545, 1530, INT2)
W2(300, 1375, 410, 1375, INT2)                     # divisória da copa
W2(410, 1345, 410, 1375, INT2)
W2(410, 1345, 540, 1345, INT2)
W2(225, 1490, 225, 1570, INT2)                     # sanitários INC
W2(125, 1490, 310, 1490, INT2)

# bancada da copa e mesa redonda (indicada no croqui)
rect(tx(140), ty(1235), tx(380), ty(1200))
msp.add_circle((tx(440), ty(1440)), 1200, dxfattribs={"layer": "A-FURN", "linetype": "DASHED"})

# textos de ambiente
TX2 = 2.6 * S2
label(tx(178), ty(527), "WC", TX2)
label(tx(258), ty(527), "WC", TX2)
label(tx(240), ty(690), "WC", TX2)
label(tx(217), ty(765), "SALA DE", TX2)
label(tx(217), ty(810), "REUNIÃO", TX2)
label(tx(375), ty(800), "ESCRITÓRIO", 2.2 * S2)
label(tx(620), ty(740), "HALL", TX2)
label(tx(650), ty(905), "ESCRI-", 2.2 * S2)
label(tx(650), ty(872), "TÓRIO", 2.2 * S2)
label(tx(440), ty(995), "ESCRITÓRIO", TX2)
label(tx(255), ty(1300), "COPA", TX2)
label(tx(457), ty(1240), "DEPÓSITO", 2.2 * S2)
label(tx(600), ty(1262), "ARQUIVO", 2.2 * S2)
label(tx(600), ty(1222), "/ RH", 2.2 * S2)
label(tx(606), ty(1472), "ESC.", TX2)
label(tx(175), ty(1530), "INC.", TX2)
label(tx(265), ty(1530), "INC.", TX2)
label(tx(495), ty(595), "RACK DVR", 2.6 * S2)
label(tx(495), ty(560), "+ CENTRAL DE ALARME", 2.6 * S2)

# dispositivos (numeração e posição conforme croqui)
DEV = 2.5 * S2
def dev_green(px, py, n):
    cx, cy, s = tx(px), ty(py), 400
    rect(cx - s, cy - s, cx + s, cy + s, layer="SEG-DISP")
    label(cx, cy, str(n), DEV, layer="SEG-DISP")

def dev_red(px, py, r=180):
    disc(tx(px), ty(py), r, 1, "SEG-SENSOR")

for px, py, n in [(700, 585, 3), (690, 1085, 1), (270, 915, 14), (520, 955, 15),
                  (545, 1035, 16), (575, 1285, 12), (515, 1395, 13)]:
    dev_green(px, py, n)
for px, py in [(705, 790), (280, 930), (525, 935), (520, 1045), (395, 1290),
               (520, 1250), (520, 1352)]:
    dev_red(px, py)
disc(tx(520), ty(685), 260, 1, "SEG-SENSOR")         # central / rack
label(tx(690), ty(765), "2", DEV, layer="SEG-SENSOR")

# cotas (estimadas)
dim_h(tx(125), tx(668), ty(1575), -1200, "ARQ150")
dim_h(tx(125), tx(310), 0, -2400, "ARQ150")
dim_v(tx(125), 0, ty(1180), -1200, "ARQ150")
dim_v(tx(125), 0, ty(440), -2400, "ARQ150")
dim_h(tx(140), tx(755), ty(440), 1200, "ARQ150")
dim_h(tx(295), tx(585), ty(1055), -600, "ARQ150")


# =====================================================================
# FOLHAS (paper space, A3 paisagem, cartela, legenda, escala gráfica)
# =====================================================================
def frame_and_titleblock(layout, S, title, n):
    layout.add_lwpolyline([(5, 5), (415, 5), (415, 292), (5, 292)], close=True,
                          dxfattribs={"layer": "TITULO"})
    layout.add_lwpolyline([(10, 10), (410, 10), (410, 287), (10, 287)], close=True,
                          dxfattribs={"layer": "TITULO"})
    layout.add_lwpolyline([(230, 10), (410, 10), (410, 62), (230, 62)], close=True,
                          dxfattribs={"layer": "TITULO"})
    for y in (23, 36, 49):
        layout.add_line((230, y), (410, y), dxfattribs={"layer": "TITULO"})
    rows = [
        "PROJETO: LAYOUT DE SEGURANÇA E PLANTA BAIXA",
        f"DESENHO: {title}",
        f"ESCALA: 1:{S}      DATA: 03/12/2026      REV.: R00",
        f"FOLHA: {n}/2      COTAS EM mm (ESTIMADAS DO CROQUI)",
    ]
    for i, text in enumerate(rows):
        y = 56.5 - i * 13
        layout.add_text(text, dxfattribs={"height": 2.8, "layer": "TITULO",
                                          "insert": (234, y - 1.4)})


def legend(layout):
    layout.add_text("LEGENDA", dxfattribs={"height": 3.2, "layer": "TITULO", "insert": (15, 60)})
    # parede
    layout.add_hatch(color=8, dxfattribs={"layer": "A-ANNO-SYMB"}).paths.add_polyline_path(
        [(15, 53), (25, 53), (25, 58), (15, 58)], is_closed=True)
    layout.add_text("Parede existente (a confirmar)", dxfattribs={"height": 2.5, "insert": (28, 54.5)})
    # dispositivo numerado
    layout.add_lwpolyline([(15, 42), (21, 42), (21, 48), (15, 48)], close=True,
                          dxfattribs={"layer": "SEG-DISP"})
    layout.add_text("Dispositivo numerado (nº do croqui)", dxfattribs={"height": 2.5, "insert": (28, 43.5)})
    # sensor
    layout.add_circle((18, 36), 1.6, dxfattribs={"layer": "SEG-SENSOR"})
    layout.add_text("Sensor / ponto de detecção (a confirmar)", dxfattribs={"height": 2.5, "insert": (28, 34.5)})
    # ampliação
    layout.add_line((120, 58), (130, 58), dxfattribs={"layer": "A-PROP", "linetype": "DASHED", "ltscale": 20})
    layout.add_text("Ampliação prevista", dxfattribs={"height": 2.5, "insert": (133, 56.5)})
    # porta
    layout.add_line((120, 48), (126, 48), dxfattribs={"layer": "A-DOOR"})
    layout.add_arc((120, 48), 6, 0, 90, dxfattribs={"layer": "A-DOOR"})
    layout.add_text("Porta – sentido de abertura", dxfattribs={"height": 2.5, "insert": (133, 46.5)})
    # janela
    for dy in (-1, 0, 1):
        layout.add_line((120, 38 + dy), (130, 38 + dy), dxfattribs={"layer": "A-GLAZ"})
    layout.add_text("Janela", dxfattribs={"height": 2.5, "insert": (133, 36.5)})


def scale_bar(layout, S):
    L = 2000 / S  # 2 m em papel
    y = 18
    for i, seg_x in enumerate((15, 15 + L / 2)):
        layout.add_lwpolyline([(seg_x, y), (seg_x + L / 2, y), (seg_x + L / 2, y + 1.5), (seg_x, y + 1.5)],
                              close=True, dxfattribs={"layer": "A-ANNO-SYMB"})
    for x, t in ((15, "0"), (15 + L / 2, "1"), (15 + L, "2 m")):
        layout.add_text(t, dxfattribs={"height": 2.5, "insert": (x - 1, y - 4)})


def north_arrow(layout):
    layout.add_lwpolyline([(395, 252), (392, 262), (398, 262)], close=True,
                          dxfattribs={"layer": "A-ANNO-SYMB"})
    layout.add_text("N", dxfattribs={"height": 3.2, "insert": (393.5, 264)})


def sheet(name, S, center, title, n):
    layout = doc.layouts.new(name)
    layout.page_setup(size=(420, 297), margins=(10, 10, 10, 10), units="mm", scale=(1, 1))
    frame_and_titleblock(layout, S, title, n)
    layout.add_viewport(center=(210, 177), size=(400, 210), view_center_point=center,
                        view_height=210 * S)
    legend(layout)
    scale_bar(layout, S)
    north_arrow(layout)
    return layout


sheet("FOLHA 1 - TREINAMENTO", S1, (11000, 4500),
      "PLANTA BAIXA – SALA DE TREINAMENTO, GUARITA E VESTIÁRIOS", 1)
sheet("FOLHA 2 - ESCRITORIOS", S2, (47560, 13620),
      "PLANTA BAIXA – ESCRITÓRIOS, COPA E DEPÓSITO – LAYOUT DE DISPOSITIVOS", 2)

doc.saveas(DXF_PATH)

# ---------- pré-visualização PNG (verificação visual) ----------
for lay in doc.layouts:
    if lay.name == "Model":
        continue
    fig = plt.figure(figsize=(16.5, 11.7), dpi=110)
    ax = fig.add_axes([0, 0, 1, 1])
    ctx = RenderContext(doc)
    out = MatplotlibBackend(ax)
    Frontend(ctx, out).draw_layout(lay, finalize=True)
    fname = "folha_1_treinamento.png" if "1" in lay.name else "folha_2_escritorios.png"
    fig.savefig(os.path.join(OUT, fname), dpi=110, facecolor="white")
    plt.close(fig)

print("OK", DXF_PATH)
