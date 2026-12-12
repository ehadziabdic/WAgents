# Stremio server

Short rule (moved verbatim from AGENTS.md Toolbox notes, Pass 4 trim):

- When the user says run/start the Stremio server, run `powershell -ExecutionPolicy Bypass -File "C:\Users\eminha\Documents\scripts\stremio-control.ps1" --start`.
- When the user says stop the Stremio server, run `powershell -ExecutionPolicy Bypass -File "C:\Users\eminha\Documents\scripts\stremio-control.ps1" --stop` via the shell tool.
- No other Stremio steps.
