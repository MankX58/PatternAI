"""Relee xlsx exportados con openpyxl (un lector independiente de ExcelJS) y falla si alguno no abre.
Uso: python3 -I scripts/verify-xlsx.py tmp/export/*.xlsx
"""
import sys
import zipfile

import openpyxl

failed = False
for path in sys.argv[1:]:
    try:
        wb = openpyxl.load_workbook(path)
        ws = wb.worksheets[0]
        with zipfile.ZipFile(path) as z:
            bad = z.testzip()
            media = [n for n in z.namelist() if n.startswith("xl/media/")]
        if bad:
            raise ValueError(f"entrada corrupta en el zip: {bad}")
        print(f"OK  {path}: hojas={wb.sheetnames} imágenes={len(ws._images)} media={len(media)} A3={ws['A3'].value!r}")
    except Exception as e:  # noqa: BLE001 - se reporta cualquier fallo de lectura
        failed = True
        print(f"ERR {path}: {e}")
sys.exit(1 if failed else 0)
