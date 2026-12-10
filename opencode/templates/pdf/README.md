# PDF (LaTeX) templates

PDF deliverables are written in LaTeX from a template here, compiled by an online renderer API, and the PDF saved locally next to the .tex source. This folder is PDF-only; Word templates live in ../docx/.

| File | Use |
|---|---|
| default-aqua075E5D.tex | DEFAULT. Aquamarine #075E5D family, article class, TOC from headings, captions/references via \caption/\ref |

Custom templates: drop .tex files into this folder; agents list this directory and pick by fit. Keep real structure: sections/subsections (no skipped levels), figure/table captions with labels, cross-references by \ref, lists via itemize/enumerate, bibliography via bibtex or thebibliography (never a typed fake reference list).

Compile (verified live 2026-12-11, no keys, no MCP, no premium):
1. PRIMARY lattedit: POST https://lattedit.xyz/api/v1/compile JSON {compiler:pdflatex, main:main.tex, files:[{path,encoding:utf8,content}]} -> {status, pdf (base64), log}. No auth, 20 compiles/min/IP. Write pdf bytes to disk, check status+log (LaTeX errors can still return HTTP 200).
2. FALLBACK Pressa anonymous: POST https://api.pressa.dev/api/v1/compile JSON {latex, compiler} no key (3/day anonymous; free key raises to 50/mo) -> pdf_url signed link, download it.
3. FALLBACK LaTeX.Online: POST https://latex.ytotech.com/builds/sync multipart fileformat=pdf compiler=pdflatex file=@main.tex -> PDF bytes. Free, rate-limited, pdflatex only.
Never claim a PDF after a failed compile: deliver .tex + exact error, fix, retry. Math renders natively (pdflatex/xelatex).