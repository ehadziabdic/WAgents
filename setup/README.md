# WAgents Setup TUI

A polished Windows-first installer that **detects what already exists** before asking anything, then offers Install, Manage or Update. Built with `terminal-kit` for clickable menus and arrow navigation; `@inquirer/prompts` remains the keyboard/non-TTY fallback.

## Run

```powershell
cd setup
npm install
node setup-tui.mjs
```

The opening DETECT panel shows OpenCode CLI, OpenChamber (version and whether it is running), WAgents agents/skills/MCPs, config root, saved state and extension version gates. Then:

| State | Menu |
|---|---|
| Nothing installed | Install WAgents, Install core tools only, Review plan (dry run), Quit |
| WAgents found | Update everything, Manage components, Reconfigure / install again, Verify installation, Quit |
| Partial install | Complete setup, Manage components, Verify installation, Quit |

## Manage components

MANAGE is a toggle editor, not a re-installer. It offers: Toggle agents, Toggle skills, Toggle MCP servers, Toggle extensions, Review staged changes, Verify installation, Back.

- A toggle screen lists every installable item with its current state (`on`/`off`). ENTER or SPACE flips an item into the staged buffer; flipping it again removes it from the buffer.
- Nothing is written until you open Review staged changes and choose Apply. Discard clears the buffer; Esc returns one screen.
- Agents and skills toggle by renaming to/from a `.disabled` suffix, so no file is ever deleted. MCPs flip the `disabled` flag in `opencode.json`. Extensions flip OpenChamber's `disabledGuests` record in `extensions.json`, preserving all other registry keys.
- After Apply the result summary stays on screen; Enter returns to the manage menu with fresh state. A `--dry-run` session stages and reports changes without writing them.

## Navigation and visuals

- Single-column lists with a `> ` cursor, number accelerators (`1-7`) and letter hotkeys. **UP/DOWN** or **j/k** move, **ENTER** runs, **ESC** goes back one screen (at the root it does nothing), **q** quits.
- Mouse click works when the terminal forwards mouse events (`grabInput({mouse:'button'})`); the keyboard is always the full contract.
- In Manage toggle screens ENTER or SPACE flips the highlighted item; in the guided MCP selection SPACE toggles choices and ENTER continues.
- Branded DETECT / MENU / CONFIGURE / EXECUTE / SUMMARY screens, static step list with one spinner on the active row, `[PASS]/[RUN]/[DEFER]/[FAIL]` text tags. Color is never the only signal.
- Panel borders are measured with `terminal-kit` display width, so ANSI codes and wide characters never break alignment.
- Respects `NO_COLOR`, `TERM=dumb`, `WAGENTS_THEME=plain`, `WAGENTS_REDUCED_MOTION=1` and non-TTY.

## Flags

`--action install|core|review|update|verify|manage|agents|mcps|config|extensions|exit`, `--config-root <dir>`, `--openchamber-root <dir>`, `--state <json>`, `--dry-run`, `--non-interactive`, `--update`, `--install-extensions`, `--install-openchamber`, `--safe-only`, `--skip-cli`, `--continue-on-error`, `--repo <dir>`, and `--edition <edition>` only when it matches this edition.

Non-interactive runs finish with exit code `0` on success, `1` when any step failed (including `--action verify`), and `2` for usage errors, so CI and scripts can gate on them.

Every step is independently runnable:

```powershell
node steps/03_opencode_config.mjs --state <json> --config-root <dir> --edition public --dry-run --json
```

Contract: STDOUT one final JSON line `{step,status,changed,details,started,finished}`; STDERR redacted human log; EXIT `0` ok/already, `1` failed, `3` needs-config (defer).

## Safety and correctness

- Keys entered interactively are stored with DPAPI (CurrentUser), referenced in config as `{env:NAME}`, and hydrated by a generated launcher. No plaintext in argv, stdout, stderr, state or logs; secrets are stripped from child processes that do not need them.
- This public edition is safe-only: offensive agents, skills and the jailbreak resolver are never installed, and `jailbreaks/` is never copied.
- OpenChamber extensions are cloned only when the installed version satisfies their `minVersion` (prerelease builds compare by their numeric version), and approval is still clicked in the OpenChamber UI.
- OpenCode config is patched with `jsonc-parser` `modify`/`applyEdits`; OpenChamber config uses allowlisted deep merges. Dry-run writes no config and uses a throwaway state file.

## Tests

```powershell
npm test
```

`tests/smoke.mjs` runs all steps in dry-run. `tests/integration.mjs` runs a real install on a throwaway config root and asserts safe-only exclusion, env-reference wiring, no plaintext secrets, offensive consent and extension/version behavior. No live config is touched.
