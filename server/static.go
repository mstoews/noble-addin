package main

import (
	"net/http"
	"strings"
)

// newStaticHandler serves the addin bundle from dir. HTML files get a
// no-store Cache-Control so a rebuild shows up immediately; other assets
// (JS, CSS, images) can be cached briefly.
func newStaticHandler(dir string) http.Handler {
	fs := http.FileServer(http.Dir(dir))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, ".html") || r.URL.Path == "/" {
			w.Header().Set("Cache-Control", "no-store")
		}
		fs.ServeHTTP(w, r)
	})
}
