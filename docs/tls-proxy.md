# TLS termination for the noble-addin server

The Go server binds to `127.0.0.1:8000` over plain HTTP. Office requires
**HTTPS** for the task-pane `SourceLocation`, so a local reverse proxy is
required. Two options below.

## Option A — Caddy (recommended for local dev)

Caddy will provision a locally-trusted cert via its internal CA. On
first run it installs its root into your system trust store, so Excel
and browsers accept the cert without warnings.

### Caddyfile

```caddy
addin.localhost {
    tls internal
    reverse_proxy 127.0.0.1:8000
}
```

### Run

```bash
# one-time: install Caddy, then let it install its local root cert
caddy trust

# in another terminal, from the dir holding the Caddyfile
caddy run
```

Then set `PUBLIC_URL=https://addin.localhost` and regenerate the
manifest:

```bash
make manifest PUBLIC_URL=https://addin.localhost
make server-run
```

## Option B — nginx

nginx doesn't bundle a CA, so you'll need a cert from
[`mkcert`](https://github.com/FiloSottile/mkcert) (or another tool).

```bash
mkcert -install
mkcert addin.localhost
# produces addin.localhost.pem + addin.localhost-key.pem
```

### nginx.conf snippet

```nginx
server {
    listen 443 ssl http2;
    server_name addin.localhost;

    ssl_certificate     /path/to/addin.localhost.pem;
    ssl_certificate_key /path/to/addin.localhost-key.pem;

    location / {
        proxy_pass         http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_set_header   X-Forwarded-For   $remote_addr;
        proxy_buffering    off;
    }
}
```

Point `/etc/hosts` at `127.0.0.1 addin.localhost` (only needed if you're
not using `.localhost`, which most OSes resolve automatically).

## Verifying

```bash
curl -sS https://addin.localhost/api/hello | jq
# -> {"ok":true,"server":"noble-addin","time":"..."}
```

If the proxy is healthy, Excel will accept the manifest's
`SourceLocation=https://addin.localhost/taskpane.html` and load the pane.

## Production

The add-in doesn't care *what* terminates TLS — any proxy (Caddy,
nginx, Traefik, AWS ALB, Cloudflare) works as long as:

1. It fronts `http://127.0.0.1:8000` (or wherever the Go server binds).
2. `PUBLIC_URL` matches the public origin and the manifest is
   regenerated with that value.
3. The cert chain is trusted by whatever host runs Excel.
