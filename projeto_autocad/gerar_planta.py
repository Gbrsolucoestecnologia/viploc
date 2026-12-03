"""
Gera planta_salas.dxf (AutoCAD R2018) a partir dos dois croquis, SEM medidas reais.
Tudo é traçado a partir das coordenadas (em pixels) lidas nas fotos:
  - Croqui 1 (girado 90°): transformado para ficar com o texto na horizontal.
  - Croqui 2: usado como está na foto.
Não há portas, janelas, mobiliário nem cotas numéricas que não estejam no croqui.
Escala: ilustrativa (sem medidas). Cotas: "a medir".
"""
import math, os
import ezdxf
from ezdxf.enums import TextEntityAlignment
from ezdxf.addons.drawing import RenderContext, Frontend
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
import matplotlib.pyplot as plt

OUT = os.path.dirname(os.path.abspath(__file__))
doc = ezdxf.new("R2018", setup=True)
doc.units = ezdxf.units.MM
msp = doc.modelspace()

LAYERS = {
    "A-WALL": (8, "CONTINUOUS"), "A-FURN": (9, "CONTINUOUS"), "A-PROP": (6, "DASHED"),
    "A-ANNO-TEXT": (7, "CONTINUOUS"), "A-ANNO-SYMB": (7, "CONTINUOUS"),
    "SEG-DISP": (3, "CONTINUOUS"), "SEG-SENSOR": (1, "CONTINUOUS"),
    "SEG-ROTA": (3, "CONTINUOUS"), "TITULO": (7, "CONTINUOUS"),
}
for n, (c, lt) in LAYERS.items():
    doc.layers.add(n, color=c, linetype=lt)

# ---------- transformações px -> mm ----------
K1 = 18.0   # mm por pixel, croqui 1
W1 = 923    # largura da foto 1 (px)
def T1(px, py):            # rotação de 90° anti-horário: texto na horizontal
    return (py * K1, (W1 - px) * K1)

K2 = 24.0   # mm por pixel, croqui 2
def T2(px, py):
    return (40000 + (px - 125) * K2, (1575 - py) * K2)

# ---------- primitivas ----------
def poche(p0, p1, t, T):
    """Parede: retângulo cheio (poché) entre dois pontos px, espessura t px."""
    (x0, y0), (x1, y1) = p0, p1
    if y0 == y1:
        xa, xb, ya, yb = min(x0, x1), max(x0, x1), y0 - t / 2, y0 + t / 2
    else:
        xa, xb, ya, yb = x0 - t / 2, x0 + t / 2, min(y0, y1), max(y0, y1)
    corners = [T(xa, ya), T(xb, ya), T(xb, yb), T(xa, yb)]
    h = msp.add_hatch(color=8, dxfattribs={"layer": "A-WALL"})
    h.set_solid_fill()
    h.paths.add_polyline_path(corners, is_closed=True)

def line_px(pts, T, layer="A-FURN", **kw):
    msp.add_lwpolyline([T(*p) for p in pts], close=False,
                       dxfattribs={"layer": layer, **kw})

def label(p, s, h, T, layer="A-ANNO-TEXT"):
    x, y = T(*p)
    t = msp.add_text(s, dxfattribs={"height": h, "layer": layer})
    t.set_placement((x, y), align=TextEntityAlignment.MIDDLE_CENTER)

def disc(p, r_px, color, layer, T):
    cx, cy = T(*p); r = r_px * K2
    pts = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in [i * 2 * math.pi / 24 for i in range(24)]]
    h = msp.add_hatch(color=color, dxfattribs={"layer": layer})
    h.set_solid_fill(); h.paths.add_polyline_path(pts, is_closed=True)

def bounds(points, T):
    xs, ys = zip(*[T(*p) for p in points])
    return min(xs), min(ys), max(xs), max(ys)

# =====================================================================
# CROQUI 1 – sala de treinamento, guarita, vestiários, escada (px da foto)
# =====================================================================
T = T1
W = 6  # espessura da parede em px
walls1 = [
    ((18, 830), (400, 830)), ((18, 830), (18, 1235)), ((18, 1235), (355, 1235)),
    ((220, 830), (220, 1235)), ((18, 1065), (220, 1065)),
    ((110, 830), (110, 920)), ((110, 920), (175, 920)), ((175, 920), (175, 975)),
    ((255, 835), (255, 970)), ((255, 970), (400, 970)), ((255, 835), (400, 835)),
    ((400, 835), (400, 970)),
    ((265, 970), (265, 1075)), ((350, 970), (350, 1075)), ((265, 1075), (350, 1075)),
    ((265, 1125), (265, 1235)), ((355, 1125), (355, 1235)), ((265, 1125), (355, 1125)),
    ((655, 970), (795, 970)), ((795, 970), (795, 1245)), ((655, 1240), (795, 1240)),
]
for a, b in walls1:
    poche(a, b, W, T)
for y in range(1140, 1221, 13):                       # degraus (conforme croqui)
    line_px([(265, y), (355, y)], T, "A-FURN")
# extensão tracejada (conforme croqui)
line_px([(262, 770), (800, 770), (665, 870), (655, 970)], T, "A-PROP", linetype="DASHED", ltscale=40)
line_px([(655, 970), (640, 1240), (390, 1240), (400, 970)], T, "A-PROP", linetype="DASHED", ltscale=40)
# linha verde "rota interna" (conforme croqui)
line_px([(400, 975), (655, 975)], T, "SEG-ROTA")
label((527, 1000), "ROTA INTERNA (A CONFIRMAR)", 4.0 * 1, T, "SEG-ROTA")

label((327, 902), "SALA DE", 9.0, T)
label((327, 868), "TREINAMENTO", 9.0, T)
label((307, 1022), "GUARITA", 9.0, T)
label((310, 1180), "ESCADA", 9.0, T)
label((119, 947), "VESTIÁRIO", 9.0, T)
label((119, 1150), "VESTIÁRIO", 9.0, T)

# =====================================================================
# CROQUI 2 – escritórios, copa e depósito (px da foto)
# =====================================================================
T = T2
EX, IN = 10, 5
walls2 = [
    # bloco superior
    ((140, 440), (300, 440)), ((140, 440), (140, 1055)), ((300, 440), (300, 625)),
    ((300, 625), (755, 625)), ((755, 625), (755, 855)), ((715, 855), (755, 855)),
    ((715, 855), (715, 1055)), ((140, 1055), (715, 1055)),
    ((215, 440), (215, 615)), ((140, 645), (300, 645)), ((185, 645), (185, 735)),
    ((185, 735), (295, 735)), ((295, 625), (295, 1055)), ((295, 735), (460, 735)),
    ((460, 625), (460, 735)), ((295, 880), (455, 880)), ((455, 735), (455, 880)),
    ((478, 668), (512, 668)), ((478, 668), (478, 718)), ((512, 668), (512, 718)),
    ((478, 718), (512, 718)), ((525, 690), (525, 805)), ((585, 805), (715, 805)),
    ((585, 805), (585, 1055)), ((295, 935), (585, 935)), ((140, 935), (295, 935)),
    # bloco inferior
    ((125, 1180), (668, 1180)), ((125, 1180), (125, 1570)), ((125, 1570), (310, 1570)),
    ((310, 1570), (310, 1530)), ((310, 1530), (668, 1530)), ((668, 1180), (668, 1530)),
    ((668, 1160), (718, 1160)), ((718, 1160), (718, 1290)), ((668, 1290), (718, 1290)),
    ((385, 1180), (385, 1300)), ((530, 1165), (530, 1300)), ((385, 1300), (530, 1300)),
    ((530, 1300), (668, 1300)), ((545, 1415), (668, 1415)), ((545, 1415), (545, 1530)),
    ((300, 1375), (410, 1375)), ((410, 1345), (410, 1375)), ((410, 1345), (540, 1345)),
    ((225, 1490), (225, 1570)), ((125, 1490), (310, 1490)),
]
for a, b in walls2:
    poche(a, b, IN if a[0] > 130 and b[0] < 740 and a[1] not in (440, 1055, 1180, 1530, 1570) else EX, T)
# degraus (conforme croqui)
for py in range(745, 790, 22):
    line_px([(715, py), (755, py)], T, "A-FURN")
for py in range(1186, 1290, 26):
    line_px([(668, py), (718, py)], T, "A-FURN")
# mesa redonda (círculo indicado no croqui, sem medida)
cx, cy = T(440, 1440); msp.add_circle((cx, cy), 50 * K2, dxfattribs={"layer": "A-FURN", "linetype": "DASHED"})

label((178, 527), "WC", 13.0, T)
label((258, 527), "WC", 13.0, T)
label((240, 690), "WC", 13.0, T)
label((217, 765), "SALA DE", 12.0, T)
label((217, 810), "REUNIÃO", 12.0, T)
label((375, 800), "ESCRITÓRIO", 10.0, T)
label((620, 740), "HALL", 12.0, T)
label((650, 905), "ESCRITÓRIO", 9.0, T)
label((440, 995), "ESCRITÓRIO", 12.0, T)
label((255, 1300), "COPA", 12.0, T)
label((457, 1240), "DEPÓSITO", 10.0, T)
label((600, 1262), "ARQUIVO", 10.0, T)
label((600, 1222), "/ RH", 10.0, T)
label((606, 1472), "ESC.", 12.0, T)
label((175, 1530), "INC.", 10.0, T)
label((265, 1530), "INC.", 10.0, T)
label((495, 595), "RACK DVR", 12.0, T)
label((495, 560), "+ CENTRAL DE ALARME", 12.0, T)

def dev_green(p, n):
    cx, cy = T(*p); s = 400
    msp.add_lwpolyline([(cx - s, cy - s), (cx + s, cy - s), (cx + s, cy + s), (cx - s, cy + s)],
                       close=True, dxfattribs={"layer": "SEG-DISP"})
    label(p, str(n), 10.0, T, "SEG-DISP")

for p, n in [((700, 585), 3), ((690, 1085), 1), ((270, 915), 14), ((520, 955), 15),
             ((545, 1035), 16), ((575, 1285), 12), ((515, 1395), 13)]:
    dev_green(p, n)
for p in [(705, 790), (280, 930), (525, 935), (520, 1045), (395, 1290), (520, 1250), (520, 1352)]:
    disc(p, 7.5, 1, "SEG-SENSOR", T)
disc((520, 685), 11, 1, "SEG-SENSOR", T)       # central / rack
label((690, 765), "2", 12.0, T, "SEG-SENSOR")

# =====================================================================
# Folhas (paper space A3) – sem escala numérica, cotas "a medir"
# =====================================================================
def sheet(name, T, pts, title, n):
    x0, y0, x1, y1 = bounds(pts, T)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    S = max((x1 - x0) / 380, (y1 - y0) / 210) * 1.08
    layout = doc.layouts.new(name)
    layout.page_setup(size=(420, 297), margins=(10, 10, 10, 10), units="mm", scale=(1, 1))
    layout.add_lwpolyline([(5, 5), (415, 5), (415, 292), (5, 292)], close=True, dxfattribs={"layer": "TITULO"})
    layout.add_lwpolyline([(10, 10), (410, 10), (410, 287), (10, 287)], close=True, dxfattribs={"layer": "TITULO"})
    layout.add_lwpolyline([(230, 10), (410, 10), (410, 62), (230, 62)], close=True, dxfattribs={"layer": "TITULO"})
    for yy in (23, 36, 49):
        layout.add_line((230, yy), (410, yy), dxfattribs={"layer": "TITULO"})
    rows = ["PROJETO: LAYOUT DE SEGURANÇA E PLANTA BAIXA", f"DESENHO: {title}",
            "ESCALA: ILUSTRATIVA (SEM MEDIDAS)      DATA: 03/12/2026      REV.: R00",
            f"FOLHA: {n}/2      COTAS: A MEDIR EM CAMPO"]
    for i, s in enumerate(rows):
        layout.add_text(s, dxfattribs={"height": 2.8, "layer": "TITULO", "insert": (234, 55.1 - i * 13)})
    layout.add_text("LEGENDA", dxfattribs={"height": 3.2, "layer": "TITULO", "insert": (15, 60)})
    layout.add_hatch(color=8, dxfattribs={"layer": "A-ANNO-SYMB"}).paths.add_polyline_path(
        [(15, 53), (25, 53), (25, 58), (15, 58)], is_closed=True)
    layout.add_text("Parede (conforme croqui)", dxfattribs={"height": 2.5, "insert": (28, 54.5)})
    layout.add_lwpolyline([(15, 42), (21, 42), (21, 48), (15, 48)], close=True, dxfattribs={"layer": "SEG-DISP"})
    layout.add_text("Dispositivo numerado (nº do croqui)", dxfattribs={"height": 2.5, "insert": (28, 43.5)})
    layout.add_circle((18, 36), 1.6, dxfattribs={"layer": "SEG-SENSOR"})
    layout.add_text("Sensor / ponto de detecção (a confirmar)", dxfattribs={"height": 2.5, "insert": (28, 34.5)})
    layout.add_line((120, 58), (130, 58), dxfattribs={"layer": "A-PROP", "linetype": "DASHED", "ltscale": 2})
    layout.add_text("Extensão tracejada (conforme croqui)", dxfattribs={"height": 2.5, "insert": (133, 56.5)})
    layout.add_line((120, 42), (130, 42), dxfattribs={"layer": "SEG-ROTA"})
    layout.add_text("Rota interna (a confirmar)", dxfattribs={"height": 2.5, "insert": (133, 40.5)})
    layout.add_viewport(center=(210, 177), size=(400, 210), view_center_point=(cx, cy), view_height=210 * S)
    layout.add_text("N", dxfattribs={"height": 3.2, "insert": (393.5, 264)})
    layout.add_lwpolyline([(395, 252), (392, 262), (398, 262)], close=True, dxfattribs={"layer": "A-ANNO-SYMB"})
    return layout

sheet("FOLHA 1 - TREINAMENTO", T1,
      [(18, 770), (800, 770), (800, 1245), (18, 1245)],
      "PLANTA – SALA DE TREINAMENTO, GUARITA, VESTIÁRIOS E ESCADA", 1)
sheet("FOLHA 2 - ESCRITORIOS", T2,
      [(125, 440), (755, 440), (755, 1575), (125, 1575)],
      "PLANTA – ESCRITÓRIOS, SALA DE REUNIÃO, COPA E DEPÓSITO", 2)

doc.saveas(os.path.join(OUT, "planta_salas.dxf"))
for lay in doc.layouts:
    if lay.name == "Model":
        continue
    fig = plt.figure(figsize=(16.5, 11.7), dpi=110)
    ax = fig.add_axes([0, 0, 1, 1])
    Frontend(RenderContext(doc), MatplotlibBackend(ax)).draw_layout(lay, finalize=True)
    fname = "folha_1_treinamento.png" if "1" in lay.name else "folha_2_escritorios.png"
    fig.savefig(os.path.join(OUT, fname), dpi=110, facecolor="white")
    plt.close(fig)
print("OK")
