# noble-addin

Excel task-pane add-in, served by a small Go server that also proxies
calls to [noble-go-server](https://github.com/mstoews/noble-go-server).
The add-in loads its HTML from this Go server and calls relative API
paths — one origin for everything.

```
┌──────────────┐   /api/hello         ┌──────────────┐
│   Excel      │ ───────────────────▶ │              │
│   task pane  │   /api/noble/...     │  noble-addin │  Bearer<NOBLE_TOKEN>
│   (HTML/TS)  │ ───────────────────▶ │    server    │ ────────────▶ noble-go-server
│              │   static files       │   (Go)       │
│              │ ◀─────────────────── │              │
└──────────────┘                      └──────────────┘
        ▲                                     ▲
        │  HTTPS (Caddy / nginx)              │  plain HTTP, 127.0.0.1:8000
```

## Layout

```
server/    Go reverse-proxy + static file + manifest renderer (no deps)
addin/     TypeScript + webpack Office.js add-in (built into addin/dist/)
docs/      TLS-proxy recipes
```

## Prereqs

- Go 1.22+
- Node 18+ and npm
- Excel desktop (Windows/Mac). Excel Online also works if you host the
  add-in somewhere reachable.
- A running `noble-go-server` (default `http://localhost:8080`)
- A Firebase ID token — generate with `make login ENV=dev` inside the
  noble-go-server repo; copy the `api_key` value.
- A local HTTPS proxy (see [docs/tls-proxy.md](docs/tls-proxy.md)) —
  Caddy is the easy path.

## Quick start

```bash
# one-time
make install

# run the stack
export NOBLE_TOKEN=<firebase id token from `make login ENV=dev`>
export PUBLIC_URL=https://addin.localhost   # or whatever your proxy fronts
make dev   # runs addin-build + manifest + server-run
```

`make dev` will:
1. webpack-build the add-in into `addin/dist/`
2. Render `addin/manifest.template.xml` into `addin/dist/manifest.xml`
   with `PUBLIC_URL` substituted
3. Start the Go server on `127.0.0.1:8000`

In a separate terminal, start your TLS proxy (e.g. `caddy run` with the
Caddyfile from [docs/tls-proxy.md](docs/tls-proxy.md)).

Finally, sideload the manifest in Excel:
**Insert → My Add-ins → Upload My Add-in → pick `addin/dist/manifest.xml`**.

Open the task pane from the **Noble** ribbon group. Click **Ping server**
to confirm wiring; then **Load** to populate the company dropdown, pick
periods, and **Refresh worksheet**.

## Makefile targets

| Target | What it does |
|---|---|
| `make install` | `cd addin && npm install` |
| `make addin-build` | Production webpack build → `addin/dist/` |
| `make addin-watch` | Webpack watch mode |
| `make server-run` | `go run .` in `server/` with env from the Makefile |
| `make server-build` | Build a `bin/noble-addin` binary |
| `make manifest` | Render `manifest.template.xml` → `addin/dist/manifest.xml` |
| `make dev` | addin-build + manifest + server-run |
| `make clean` | Remove `addin/dist/` and `bin/` |

## Server config (env vars)

| Var | Default | Purpose |
|---|---|---|
| `PORT` | `8000` | HTTP bind port |
| `BIND_ADDR` | `127.0.0.1` | Interface to bind — loopback by default |
| `ADDIN_DIR` | `../addin/dist` | Static files |
| `PUBLIC_URL` | `https://addin.localhost` | Stamped into manifest URLs |
| `NOBLE_BASE_URL` | `http://localhost:8080` | Upstream noble-go-server |
| `NOBLE_TOKEN` | `""` | Firebase JWT injected into proxied requests. Empty = pass through whatever the client sends. |

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/hello` | `{"ok":true,"server":"noble-addin","time":"..."}`. Connectivity probe. |
| * | `/api/noble/*` | Reverse-proxy to `${NOBLE_BASE_URL}/*`. Strips `/api/noble` prefix. Injects `Authorization: Bearer ${NOBLE_TOKEN}` if set. |
| GET | `/manifest.xml` | Live-rendered manifest with `PUBLIC_URL` substituted. Useful for sharing via a URL rather than a file. |
| GET | `/*` | Static files from `ADDIN_DIR` (the webpack output). |

## Dev workflow

- **Edit TS/HTML/CSS**: `make addin-watch` in one terminal; refresh the
  task pane in Excel (right-click the pane → Reload).
- **Edit Go**: restart the server — `Ctrl-C` + `make server-run`.
- **Change PUBLIC_URL**: re-run `make manifest` and re-sideload the
  manifest in Excel.

## Known limitations (v1)

- Firebase ID tokens expire after about 1 hour. Refresh `NOBLE_TOKEN`
  and restart the server when you see `401` in the pane.
- No request auth on the Go server. Loopback bind plus a local TLS
  proxy is the v1 security model. If you expose this publicly, add
  auth at the proxy layer.
- No automated tests for the add-in yet. The Go server can be tested
  with `go test ./...` once handlers are covered (none yet).

## Discarded earlier work

An earlier scaffold at `~/golang/src/github.com/mstoews/noble-excel-addin`
ran webpack-dev-server on `https://localhost:3000` and had the add-in
call noble-go-server directly. Superseded by this repo's proxy-based
design. The old directory can be removed safely.
