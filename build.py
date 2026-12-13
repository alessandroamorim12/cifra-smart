"""Monta app.js a partir de src/ (ordem alfabética dos arquivos)."""
import glob, os
here = os.path.dirname(os.path.abspath(__file__))
parts = [open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(here, "src", "*.js")))]
open(os.path.join(here, "app.js"), "w", encoding="utf-8").write("(function(){\n" + "\n".join(parts) + "\n})();\n")
print("app.js gerado com", len(parts), "partes")
