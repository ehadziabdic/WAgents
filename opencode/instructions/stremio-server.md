# Stremio server

Canonical bundled form (ships in opencode/scripts/stremio-control.ps1, parameter `-Action` with ValidateSet Start|Stop):

- Start: `powershell -ExecutionPolicy Bypass -File "<config-root>\scripts\stremio-control.ps1" -Action Start`
- Stop: same with `-Action Stop`

Run it from the config root that holds scripts/stremio-control.ps1 (live ~/.config/opencode or the repo opencode/ folder). Owner-machine variant: `C:\Users\eminha\Documents\scripts\stremio-control.ps1 --start|--stop` when that Documents copy is the installed one; prefer the bundled `-Action` form for repo installs. No other Stremio steps.
