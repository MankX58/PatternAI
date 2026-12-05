"""Imágenes del paso a paso: copia solo las que usan las instrucciones, reducidas a WebP (máx. 1000 px de ancho).

Fuente: el monorepo de FreeSewing (MIT), clonado en tmp/fs-docs (ver CLAUDE.md). Los SVG se copian tal cual.
Uso: python scripts/pasos-imagenes.py   → public/catalog/pasos/<diseño>/<nombre>.webp|svg
"""
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
FUENTE = RAIZ / 'tmp/fs-docs/markdown/org/docs/designs'
DESTINO = RAIZ / 'public/catalog/pasos'
ANCHO = 1000

if not FUENTE.exists():
    sys.exit('Falta tmp/fs-docs: clona el monorepo de FreeSewing (ver CLAUDE.md).')

total = 0
traducidos = {md.stem for md in (RAIZ / 'catalog/pasos-es').glob('*.md')}
originales = [md for md in (RAIZ / 'catalog/pasos-en').glob('*.md') if md.stem not in traducidos]
for md in sorted([*(RAIZ / 'catalog/pasos-es').glob('*.md'), *originales]):
    slug = md.stem
    origen = FUENTE / slug / 'instructions'
    nombres = set(re.findall(r'!\[[^\]]*\]\(([^)\s]+)\)', md.read_text(encoding='utf-8')))
    carpeta = DESTINO / slug
    if carpeta.exists():
        shutil.rmtree(carpeta)
    carpeta.mkdir(parents=True)
    for nombre in sorted(nombres):
        archivo = origen / nombre
        if not archivo.exists():
            # Algunas fuentes nombran mal la imagen (teagan: step03f.svg es Teagan03f.svg): se busca por el número.
            sufijo = nombre.lower().removeprefix('step')
            parecidos = [f for f in origen.iterdir() if f.name.lower().endswith(sufijo)]
            if len(parecidos) == 1:
                archivo = parecidos[0]
        if not archivo.exists():
            sys.exit(f'{slug}: no existe la imagen {nombre}')
        if archivo.suffix.lower() == '.svg':
            salida = carpeta / nombre  # con el nombre que usa el texto
            shutil.copyfile(archivo, salida)
        else:
            img = Image.open(archivo)
            img.seek(0)  # GIF animado: primer cuadro
            img = img.convert('RGBA' if img.mode in ('RGBA', 'LA', 'P') else 'RGB')
            if img.width > ANCHO:
                img = img.resize((ANCHO, round(img.height * ANCHO / img.width)), Image.LANCZOS)
            salida = carpeta / (Path(nombre).stem + '.webp')
            img.save(salida, 'WEBP', quality=80, method=6)
        total += salida.stat().st_size
    print(f'{slug}: {len(nombres)} imágenes')
print(f'Total: {total / 1024 / 1024:.2f} MB')
