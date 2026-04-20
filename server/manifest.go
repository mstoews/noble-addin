package main

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"text/template"
)

// manifestData is what the manifest template sees.
type manifestData struct {
	PublicURL string
}

// newManifestHandler returns an http.HandlerFunc that renders the
// manifest template at templatePath, substituting {{.PublicURL}}.
func newManifestHandler(templatePath string, cfg Config) (http.HandlerFunc, error) {
	tmpl, err := template.ParseFiles(templatePath)
	if err != nil {
		return nil, fmt.Errorf("load manifest template %q: %w", templatePath, err)
	}
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/xml; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		if err := tmpl.Execute(w, manifestData{PublicURL: cfg.PublicURL}); err != nil {
			http.Error(w, "render manifest: "+err.Error(), http.StatusInternalServerError)
		}
	}, nil
}

// renderManifestToWriter is used by the CLI -render-manifest flag so
// `make manifest` can produce a static file for Excel sideload without a
// running server.
func renderManifestToWriter(templatePath string, cfg Config, w io.Writer) error {
	tmpl, err := template.ParseFiles(templatePath)
	if err != nil {
		return fmt.Errorf("load manifest template %q: %w", templatePath, err)
	}
	return tmpl.Execute(w, manifestData{PublicURL: cfg.PublicURL})
}

// Helper to keep main.go tidy when handling the CLI mode.
func renderManifestCLI(templatePath string, cfg Config) error {
	return renderManifestToWriter(templatePath, cfg, os.Stdout)
}
