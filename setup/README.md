# WAgents Setup TUI

A polished Windows-first installer that **detects what already exists** before asking anything, then offers Install, Manage or Update. Built with `terminal-kit` for clickable menus and arrow navigation; `@inquirer/prompts` remains the keyboard/non-TTY fallback.

## Run

```powershell
cd setup
npm install
node setup-tui.mjs
```

The opening DETECT panel shows OpenCode CLI, OpenChamber, WAgents agents/skills/MCPs, config root, saved state and extension version gates. Then:

| State | Menu |
|---|---|
| Nothing installed | Install WAgents, Install core tools only, Review plan (dry run), Exit |
| WAgents found | Update everything, Manage components, Reconfigure / install again, Verify, Exit |
| Partial install | Complete setup, Manage, Exit |

MANAGE submenu: agents and skills, MCPs and secrets, config overlays, OpenChamber extensions, verify, back.

## Navigation and visuals

- Terminal-kit menus support **UP/DOWN**, **LEFT/RIGHT** (grid menus), **ENTER**, **ESC** and **mouse click** when Windows Terminal forwards mouse events (`grabInput({mouse:'button'})`).
- MCP selection uses SPACE to toggle, arrows to move, ENTER to continue.
- Branded DETECT / CONFIGURE / EXECUTE / SUMMARY screens, static step list with one spinner on the active row, `[PASS]/[RUN]/[DEFER]/[FAIL]` text tags. Color is never the only signal.
- Respects `NO_COLOR`, `TERM=dumb`, `WAGENTS_THEME=plain`, `WAGENTS_REDUCED_MOTION=1` and non-TTY.

## Flags

`--edition public|private`, `--action install|core|review|update|verify|manage|agents|mcps|config|extensions|exit`, `--config-root <dir>`, `--openchamber-root <dir>`, `--state <json>`, `--dry-run`, `--non-interactive`, `--update`, `--enable-offensive`, `--install-extensions`, `--install-openchamber`, `--safe-only`, `--skip-cli`, `--continue-on-error`, `--repo <dir>`.

Every step is independently runnable:

```powershell
node steps/03_opencode_config.mjs --state <json> --config-root <dir> --edition public --dry-run --json
```

Contract: STDOUT one final JSON line `{step,status,changed,details,started,finished}`; STDERR redacted human log; EXIT `0` ok/already, `1` failed, `3` needs-config (defer).

## Safety and correctness

- Keys entered interactively are stored with DPAPI (CurrentUser), referenced in config as `{env:NAME}`, and hydrated by a generated launcher. No plaintext in argv, stdout, stderr, state or logs; secrets are stripped from child processes that do not need them.
- PUBLIC defaults to safe-only (no cybersec, Unrestricted or resolver). PRIVATE needs explicit consent (`--enable-offensive` or the interactive prompt) before offensive agents are installed. `jailbreaks/` is never copied.
- OpenChamber extensions are cloned only when the installed version satisfies their `minVersion`, and approval is still clicked in the OpenChamber UI.
- OpenCode config is patched with `jsonc-parser` `modify`/`applyEdits`; OpenChamber config uses allowlisted deep merges. Dry-run writes no config and uses a throwaway state file.

## Tests

```powershell
npm test
```

`tests/smoke.mjs` runs all steps in dry-run. `tests/integration.mjs` runs a real install on a throwaway config root and asserts safe-only exclusion, env-reference wiring, no plaintext secrets, offensive consent and extension/version behavior. No live config is touched.
