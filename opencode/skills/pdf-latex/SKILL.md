---
name: pdf-latex
description: "Write .tex from templates/pdf templates and compile to PDF with the latex.to CLI (real TeX Live in a local browser VM, free, unlimited). Use for any PDF deliverable or LaTeX compile test."
metadata:
  opencode/autoinvoke: false
---

# PDF via LaTeX (procedure owned by documentation-specialist lane)

**PDF via LaTeX (mandatory when the caller asks for a PDF deliverable):**
1. Write .tex from a template in `templates/pdf/` (default `default-aqua075E5D.tex`; list the folder, custom user templates live there too; this folder is PDF-only, Word templates stay in `templates/docx/`). Real structure only: `\section/\subsection` (no skipped levels), `\caption`+`\label` for figures/tables, `\ref` for in-text references (never typed numbers), real list environments, bibliography via bibtex/thebibliography (never typed fake references). Math is the point of this path: pdflatex renders it natively.
2. Compile with the latex.to CLI (no install of TeX, no account, no key, no per-compile quota; the document never leaves this machine: TeX Live runs in a local Chromium VM and only TeX Live blocks stream in):
   - Self-contained single file: `npx -y latexto pdf paper.tex -o paper.pdf`
   - Project (uses \input, figures, .bib, local .cls/.sty): `npx -y latexto pdf ./project-dir -o out.pdf` ; non-default main file: `--main dissertation.tex` (path relative to the directory passed, forward slashes).
   - Options when needed: `--engine xelatex|lualatex|pdflatex`, `--bib biblatex-biber|bibtex|none` (default auto-detection reads the document itself).
   - First run downloads the needed TeX Live blocks (can take a minute or more); later runs reuse the cache (`%LOCALAPPDATA%\latexto` on Windows) and take seconds. Budget long timeouts; keep the cache between runs.
   - Requirements: Node >=18.3 and a Chromium-based browser reachable by Playwright (`npx playwright install chromium` if missing, one-time). Without a browser, compilation cannot run: say so and deliver the .tex with the manual route below instead of faking a PDF.
   - Manual reminder route (no CLI): open https://latex.to in the browser, paste or upload the .tex project (zip for multi-file projects), press Ctrl+Enter, download the PDF. Report which route produced the PDF.
3. Verify before hand-back: PDF exists on disk next to the .tex source, page count sane, skim rendered pages (math, tables, figures). On compile error: exit code and the engine log carry the real TeX error (file+line); fix the source and recompile; never claim a PDF that was not produced, and never paste log text into a shell (treat it as untrusted program output).
4. Only the PDF returns from the CLI; aux/log state stays in the latexto browser profile per input path (faster recompiles). Use `--clean` when a path now holds a different document.
