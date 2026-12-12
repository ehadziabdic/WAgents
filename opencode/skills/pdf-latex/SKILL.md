---
name: pdf-latex
description: "Write .tex from templates/pdf templates and compile to PDF via lattedit (editor bridge MCP or REST). Use for any PDF deliverable, LaTeX compile test, or Overleaf-project edit."
metadata:
  opencode/autoinvoke: false
---

# PDF via LaTeX (procedure owned by documentation-specialist lane)

**PDF via LaTeX (mandatory when the caller asks for a PDF deliverable):**
1. Write .tex from a template in `templates/pdf/` (default `default-aqua075E5D.tex`; list the folder, custom user templates live there too; this folder is PDF-only, Word templates stay in `templates/docx/`). Real structure only: `\section/\subsection` (no skipped levels), `\caption`+`\label` for figures/tables, `\ref` for in-text references (never typed numbers), real list environments, bibliography via bibtex/thebibliography (never typed fake references). Math is the point of this path: pdflatex renders it natively.
2. Compile/verify with lattedit (no key, no premium, no local engine; verified live 2026-12-11). Decision rule, FIRST match wins:
   - User picked a template/project inside the lattedit app (or says "use my lattedit project/template"): use THAT project via the editor bridge (`lattedit-app` MCP). Call `get_editor_context` first to see what is open (project, file, cursor, selection). Edit with `edit_file`/`write_file`/`replace_file` equivalents exposed by the bridge, then `compile`. Never overwrite the user's chosen template structure with `templates/pdf/` defaults.
   - User asks for a NEW tex/PDF with a local template: start from `templates/pdf/` (default aqua), then compile via remote MCP or REST below.
   - User asks to test whether tex works / throws errors: compile-verify is mandatory before claiming done (bridge `compile` when app open, else REST below). Report per-error file+line diagnostics; fix and recompile until clean or report the exact remaining error.
   Surfaces (ONE mcp only: the editor bridge; user removed the remote compile entry 2026-12-11):
   a. **Editor bridge (the lattedit route):** MCP `lattedit-app` (local stdio `npx -y lattedit-cli mcp`, Node >=22 satisfied on this PC). Requires the lattedit desktop app or tab open with Coding agents enabled in its settings; call `get_editor_context` first to confirm the live connection and see the open project/file/selection. Tools: `list_projects`, `open_project`, `create_project`, `list_files`, `read_file`, `edit_file`, `write_file`, `delete_file`, `rename_file`, `update_project`, `compile` (per-error file+line diagnostics). Edits appear live in the user's editor; lattedit saves a History version before the agent's first change. If the app is closed, say so and fall back to REST (c); do not invent a second MCP.
   b. **REST fallback:** `POST https://lattedit.xyz/api/v1/compile` JSON `{compiler:"pdflatex", main:"main.tex", files:[{path, encoding:"utf8", content}]}` (binary assets base64; optional random `workspaceKey` >=16 chars for cached recompile, never personal data) -> `{status, pdf (base64), log}`. Inspect status AND log (LaTeX errors can return HTTP 200).
   c. Other fallbacks if lattedit is down: Pressa anonymous `POST https://api.pressa.dev/api/v1/compile` (3/day no key) -> download `pdf_url`; LaTeX.Online `POST https://latex.ytotech.com/builds/sync` multipart.
   Report which surface/renderer produced the PDF. Node check: `node --version` must be >=22 for the local bridge (`npx -y lattedit-cli mcp`); this PC runs v24.
3. Verify before hand-back: PDF exists on disk, page count sane, render/skim pages (math, tables, figures). On compile error: deliver the .tex + the exact log error, fix the source, retry; never claim a PDF that was not produced.
4. Overleaf remains an option only if the user explicitly wants it (web editor manual upload, or editing a downloaded Overleaf project locally then re-rendering here). The Overleaf MCP is NOT used (needs individual premium plan, verified 2026-12-11).
5. Editing projects directly still applies locally: edit the .tex source in place, recompile, verify. Deliver .tex source + PDF together unless the caller wants PDF only.

