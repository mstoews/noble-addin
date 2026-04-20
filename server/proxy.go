package main

import (
	"fmt"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
)

// newNobleProxy builds a reverse proxy that forwards /api/noble/* to the
// upstream noble-go-server. If NOBLE_TOKEN is set, it injects the bearer
// token on every forwarded request so the add-in never handles credentials.
func newNobleProxy(cfg Config) (http.Handler, error) {
	upstream, err := url.Parse(cfg.NobleBaseURL)
	if err != nil {
		return nil, fmt.Errorf("invalid NOBLE_BASE_URL %q: %w", cfg.NobleBaseURL, err)
	}
	if upstream.Scheme == "" || upstream.Host == "" {
		return nil, fmt.Errorf("NOBLE_BASE_URL must include scheme + host, got %q", cfg.NobleBaseURL)
	}

	proxy := &httputil.ReverseProxy{
		Director: func(req *http.Request) {
			// Rewrite scheme/host to the upstream, strip our /api/noble prefix
			// so the upstream sees its own paths unchanged.
			req.URL.Scheme = upstream.Scheme
			req.URL.Host = upstream.Host
			req.Host = upstream.Host

			req.URL.Path = strings.TrimPrefix(req.URL.Path, "/api/noble")
			if req.URL.Path == "" {
				req.URL.Path = "/"
			}

			if cfg.NobleToken != "" {
				req.Header.Set("Authorization", "Bearer "+cfg.NobleToken)
			}
		},
		ErrorHandler: func(w http.ResponseWriter, r *http.Request, err error) {
			log.Printf("proxy error: %s %s -> %s: %v", r.Method, r.URL.Path, upstream.Host, err)
			http.Error(w, "upstream unavailable: "+err.Error(), http.StatusBadGateway)
		},
	}
	return proxy, nil
}
