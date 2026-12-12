"""
Extiende la fuente Blue Custard (SIL OFL 1.1, por TG / rockcake) con las letras que el español necesita
y que la fuente original no trae: á í ó ú ü ñ Á É Í Ó Ú Ñ, además de · y ×.

Los acentos se toman de los glifos que la propia fuente ya trae (é, ë y ~) y se acomodan sobre cada letra,
así que el estilo es el del autor. La OFL permite modificar y redistribuir la fuente.

Uso (desde la carpeta tools/):
    python extender_blue_custard.py Blue_Custard_v1.01.otf ../public/fonts/blue-custard-es.woff2

Necesita: pip install fonttools brotli
"""
import math
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

SRC, DST = sys.argv[1], sys.argv[2]
font = TTFont(SRC)
glyph_set = font.getGlyphSet()
cmap = font.getBestCmap()
cff = font["CFF "].cff
top = cff[cff.fontNames[0]]
char_strings = top.CharStrings


def contours_of(glyph_name):
    """Contornos de un glifo como listas de operaciones."""
    rec = RecordingPen()
    glyph_set[glyph_name].draw(rec)
    out, cur = [], []
    for op, args in rec.value:
        cur.append((op, args))
        if op in ("closePath", "endPath"):
            out.append(cur)
            cur = []
    return out


def bounds_of(contours):
    xs, ys = [], []
    for c in contours:
        for _op, args in c:
            for p in args:
                xs.append(p[0])
                ys.append(p[1])
    return min(xs), min(ys), max(xs), max(ys)


def replay(contours, pen, matrix=(1, 0, 0, 1, 0, 0)):
    tp = TransformPen(pen, matrix)
    for c in contours:
        for op, args in c:
            getattr(tp, op)(*args)


def mark_matrix(mark, base_box, scale, gap, shift_x=0):
    """Escala la marca y la coloca centrada encima de la letra, `gap` unidades arriba."""
    mx0, my0, mx1, my1 = bounds_of(mark)
    bx0, by0, bx1, by1 = base_box
    tx = (bx0 + bx1) / 2 + shift_x - scale * (mx0 + mx1) / 2
    ty = by1 + gap - scale * my0
    return (scale, 0, 0, scale, tx, ty)


# marcas tomadas de glifos que la fuente ya trae
ACUTE = [contours_of(cmap[0xE9])[2]]                       # el acento de é
DIERESIS = contours_of(cmap[0xEB])[2:4]                    # los dos puntos de ë
TILDE = contours_of(cmap[ord("~")])                        # la virgulilla


NEW = []  # (nombre, codepoint, ancho, lista de (contornos, matriz))


def add_accented(name, cp, base_char, mark, max_scale, fit, gap, shift_x=0):
    base_name = cmap[ord(base_char)]
    base = contours_of(base_name)
    box = bounds_of(base)
    mw = bounds_of(mark)[2] - bounds_of(mark)[0]
    scale = min(max_scale, fit * (box[2] - box[0]) / mw)
    parts = [(base, (1, 0, 0, 1, 0, 0)), (mark, mark_matrix(mark, box, scale, gap, shift_x))]
    NEW.append((name, cp, font["hmtx"][base_name][0], parts))


for name, cp, ch in [("aacute", 0xE1, "a"), ("iacute", 0xED, "i"), ("oacute", 0xF3, "o"), ("uacute", 0xFA, "u"),
                     ("Aacute", 0xC1, "A"), ("Eacute", 0xC9, "E"), ("Iacute", 0xCD, "I"), ("Oacute", 0xD3, "O"),
                     ("Uacute", 0xDA, "U")]:
    add_accented(name, cp, ch, ACUTE, 0.80, 0.95, 26, 10)
add_accented("udieresis", 0xFC, "u", DIERESIS, 0.80, 0.80, 26)
add_accented("ntilde", 0xF1, "n", TILDE, 0.60, 0.62, 18)
add_accented("Ntilde", 0xD1, "N", TILDE, 0.60, 0.62, 18)

# punto medio: el punto de la fuente, más chico y a media altura
period = contours_of(cmap[ord(".")])
pb = bounds_of(period)
s = 0.55
NEW.append(("periodcentered", 0xB7, font["hmtx"][cmap[ord(".")]][0],
            [(period, (s, 0, 0, s, (pb[0] + pb[2]) / 2 * (1 - s) , 330 - s * (pb[1] + pb[3]) / 2))]))

# signo de multiplicar: el "+" de la fuente girado 45 grados
plus = contours_of(cmap[ord("+")])
xb = bounds_of(plus)
cx, cy = (xb[0] + xb[2]) / 2, (xb[1] + xb[3]) / 2
a = math.radians(45)
ca, sa = math.cos(a), math.sin(a)
# rotar alrededor de (cx, cy) y dejar el centro donde estaba
NEW.append(("multiply", 0xD7, font["hmtx"][cmap[ord("+")]][0],
            [(plus, (ca, sa, -sa, ca, cx - ca * cx + sa * cy, cy - sa * cx - ca * cy))]))

glyph_order = font.getGlyphOrder()
private = top.Private
for name, cp, advance, parts in NEW:
    # medidas del glifo nuevo
    bp = BoundsPen(None)
    for contours, matrix in parts:
        replay(contours, bp, matrix)
    xmin = round(bp.bounds[0])
    # trazo nuevo en formato CFF; el ancho va relativo a nominalWidthX (o se omite si es el ancho por defecto)
    width = None if advance == private.defaultWidthX else advance - private.nominalWidthX
    pen = T2CharStringPen(width, None)
    for contours, matrix in parts:
        replay(contours, pen, matrix)
    char_string = pen.getCharString(private=private, globalSubrs=cff.GlobalSubrs)
    if name in char_strings.charStrings:
        # la fuente ya trae un glifo vacío con ese nombre: se reemplaza
        char_strings[name] = char_string
    else:
        char_strings.charStrings[name] = len(char_strings.charStringsIndex)
        char_strings.charStringsIndex.append(char_string)
        top.charset.append(name)
        glyph_order.append(name)
    font["hmtx"].metrics[name] = (advance, xmin)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[cp] = name

font.setGlyphOrder(glyph_order)
font["maxp"].numGlyphs = len(glyph_order)

# la firma digital ya no vale tras modificar la fuente
if "DSIG" in font:
    del font["DSIG"]

# nombre propio para la versión extendida (el texto de licencia se conserva tal cual)
for rec in font["name"].names:
    text = rec.toUnicode()
    if rec.nameID in (1, 4):
        rec.string = "Blue Custard ES"
    elif rec.nameID == 6:
        rec.string = "BlueCustardES"
    elif rec.nameID == 3:
        rec.string = "BlueCustardES-extendida"
    elif rec.nameID == 5:
        rec.string = "Version 01.01; con acentos del espanol agregados"

font.flavor = "woff2" if DST.lower().endswith(".woff2") else None
font.save(DST)
print("listo:", DST, "| glifos nuevos:", len(NEW))
