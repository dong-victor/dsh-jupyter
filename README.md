# @dong-victor/dsh-jupyter

Standalone Jupyter Notebook plugin for DSH: `.ipynb` files open **inline in DSH's native right sidebar** as a runnable notebook view — Python syntax highlighting, cell execution through a lazy-start Python kernel (`jupyter_client` + `ipykernel` via `python/bridge.py`), streaming outputs, and save-back.

The viewer registers an `extension`-priority resource tab (`patterns: ['*.ipynb']`) through DSH's native `ctx.sidebarRightTabs` and `sidebar.right.pane.tab` APIs (outranking the built-in fallback text previewer). Every host route is **session-scoped** — the notebook must live inside the conversation's working directory.

## Requirements

- DSH `>=0.3.0-rc.1 <0.4.0`
- Python with `jupyter_client` and `ipykernel` for cell execution:
  ```bash
  pip install jupyter_client ipykernel
  ```

## Install

```bash
dsh plugin --profile <name> add @dong-victor/dsh-jupyter
```

Restart DSH after installing. Opening any `.ipynb` file in the workspace will automatically render it with the interactive notebook editor.

## What you get

- `.ipynb` opens inline in DSH's native right sidebar as a runnable notebook editor.
- **IDEA/PyCharm-style run mode** — shortcuts and toolbar mirror IntelliJ's Jupyter support:
  - `Ctrl+Enter` — run the current cell (stays in the cell for editing).
  - `Shift+Enter` — run the current cell **and select the cell below** (creates a new cell when at the end).
  - `Ctrl+Alt+Shift+Enter` — run all code cells.
  - `Ctrl+F2` — interrupt the running kernel.
  - `Ctrl+Home` / `Ctrl+End` — move caret to start/end of the current cell; outside an editor, focus the first/last cell.
  - `Ctrl/Cmd+S` — save.
- **IDEA toolbar**: Run cell and select below · Run all · Interrupt · Restart · Shutdown · Clear all outputs · Add cell below · Move cell up/down · cell-type selector (Code/Markdown/Raw) · select above/below · kernel status indicator · save.
- **Per-cell affordances**: gutter run button on every code cell, `In [n]` execution counter, `Out[n]` on results, execution duration badge, and collapsible error tracebacks.
- **Lazy background kernel**: the Python bridge starts on the first run — no startup cost for plain browsing. Kernels keep running in the background while the tab is closed, and finished executions are written back into the `.ipynb` file. Reopening a notebook re-syncs the running state and queued cells.
- **Theme-aware syntax highlighting**: follows DSH's active theme via `--dsw-*` tokens.

## Architecture

- `src/index.ts` (host half): mounts the fenced routes `/api/dsh-jupyter/*` (env / notebook GET+PUT / kernel lifecycle) and the kernel WebSocket upgrade, with one `KernelManager` per notebook path. Every request carries `sessionId` and `path`; `src/host/gate.ts` requires the canonical path to stay inside the session's authoritative working directory.
- `python/bridge.py`: a JSON-lines RPC shim that owns the real Jupyter kernel (all ZeroMQ handling stays in Python — no native ZMQ bindings in Node).
- `src/client/` (client half): registers the `.ipynb` tab type via `ctx.sidebarRightTabs` and renders `NotebookView` inside `sidebar.right.pane.tab`, talking to the host through a session-scoped `JupyterApi`.

## Security

All routes pass the same browser-trust and authentication check as the DSH `/api` gateway (`connection.admit`, falling back to Host/Origin loopback checks), and notebook paths are gated to the session's working directory.

## Build & Test

```bash
pnpm install
pnpm run build
pnpm test
```

## License

MIT
