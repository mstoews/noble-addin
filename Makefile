# noble-addin monorepo
#
# Server (Go) serves the built add-in bundle + an /api/hello probe +
# a reverse-proxy to noble-go-server. TLS is handled by an external
# proxy (see docs/tls-proxy.md).

PUBLIC_URL ?= https://addin.localhost
PORT ?= 8000
NOBLE_BASE_URL ?= http://localhost:8080

.PHONY: help install addin-build addin-watch server-run server-build manifest dev clean

help:
	@echo "Targets:"
	@echo "  install       — npm install inside addin/"
	@echo "  addin-build   — webpack production build -> addin/dist/"
	@echo "  addin-watch   — webpack watch mode"
	@echo "  server-run    — go run the server (PORT=$(PORT), NOBLE_BASE_URL=$(NOBLE_BASE_URL))"
	@echo "  server-build  — go build -> bin/noble-addin"
	@echo "  manifest      — render addin/manifest.template.xml with PUBLIC_URL=$(PUBLIC_URL)"
	@echo "  dev           — addin-build + manifest + server-run"
	@echo "  clean         — remove addin/dist/ and bin/"

install:
	cd addin && npm install

addin-build:
	cd addin && npx webpack --mode production

addin-watch:
	cd addin && npx webpack --mode development --watch

server-run:
	cd server && PORT=$(PORT) NOBLE_BASE_URL=$(NOBLE_BASE_URL) PUBLIC_URL=$(PUBLIC_URL) go run .

server-build:
	mkdir -p bin
	cd server && go build -o ../bin/noble-addin .

manifest:
	cd server && PUBLIC_URL=$(PUBLIC_URL) go run . -render-manifest ../addin/manifest.template.xml > ../addin/dist/manifest.xml
	@echo "Wrote addin/dist/manifest.xml with PUBLIC_URL=$(PUBLIC_URL)"

dev: addin-build manifest server-run

clean:
	rm -rf addin/dist bin
