# PDF (LaTeX) templates

PDF deliverables are written in LaTeX from a template here, compiled locally
with the latex.to CLI (`npx -y latexto pdf ...`: real TeX Live in a local
browser VM, free, unlimited, the document never leaves this machine), and the
PDF saved locally next to the .tex source. No MCP, no account, no key.
This folder is PDF-only; Word templates live in ../docx/.

Manual route without the CLI: open https://latex.to in the browser, paste or
upload the .tex project (zip for multi-file projects), press Ctrl+Enter,
download the PDF.

| File | Use |
|---|---|
| default-aqua075E5D.tex | DEFAULT. Aquamarine #075E5D family, article class, TOC from headings, captions/references via \caption/\ref |

Custom templates: drop .tex files into this folder; agents list this directory and pick by fit. Keep real structure: sections/subsections (no skipped levels), figure/table captions with labels, cross-references by \ref, lists via itemize/enumerate, bibliography via bibtex or thebibliography (never a typed fake reference list).

Compile:
1. PRIMARY latex.to CLI: `npx -y latexto pdf <file-or-dir> -o <out.pdf>` (add `--main` for non-default main files in a directory project; `--engine`/`--bib` only when needed, defaults auto-detect). First run streams the needed TeX Live blocks (up to a minute or more); later runs reuse the cache and take seconds.
2. MANUAL fallback: https://latex.to in the browser (paste/upload, Ctrl+Enter, download PDF).
Never claim a PDF after a failed compile: check the exit code and engine log, deliver .tex + exact error, fix, retry. Math renders natively (pdflatex/xelatex/lualatex).
