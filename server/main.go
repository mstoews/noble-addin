package main

import (
	"context"
	"flag"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	renderTmpl := flag.String("render-manifest", "", "render the manifest template at this path to stdout and exit")
	flag.Parse()

	cfg := Load()

	// CLI mode: render the manifest and exit. Used by `make manifest`.
	if *renderTmpl != "" {
		if err := renderManifestCLI(*renderTmpl, cfg); err != nil {
			log.Fatalf("render manifest: %v", err)
		}
		return
	}

	mux := http.NewServeMux()

	// /api/hello — sanity probe
	mux.HandleFunc("GET /api/hello", helloHandler)

	// /api/noble/* — reverse proxy to upstream noble-go-server
	proxy, err := newNobleProxy(cfg)
	if err != nil {
		log.Fatalf("build proxy: %v", err)
	}
	mux.Handle("/api/noble/", proxy)

	// /manifest.xml — rendered from template. Expects template file at
	// ../addin/manifest.template.xml relative to the server working dir.
	manifestPath := "../addin/manifest.template.xml"
	if envPath := os.Getenv("MANIFEST_TEMPLATE"); envPath != "" {
		manifestPath = envPath
	}
	if _, err := os.Stat(manifestPath); err == nil {
		mh, err := newManifestHandler(manifestPath, cfg)
		if err != nil {
			log.Fatalf("build manifest handler: %v", err)
		}
		mux.HandleFunc("GET /manifest.xml", mh)
	} else {
		log.Printf("manifest template not found at %q — /manifest.xml disabled (set MANIFEST_TEMPLATE to override)", manifestPath)
	}

	// Everything else -> static files from addin/dist/
	mux.Handle("/", newStaticHandler(cfg.AddinDir))

	addr := cfg.Listen()
	srv := &http.Server{
		Addr:              addr,
		Handler:           logRequests(mux),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	// Start listening in a goroutine so we can handle signals.
	go func() {
		log.Printf("noble-addin server listening on http://%s", addr)
		log.Printf("  addin dir      : %s", cfg.AddinDir)
		log.Printf("  public URL     : %s", cfg.PublicURL)
		log.Printf("  noble upstream : %s (token set: %v)", cfg.NobleBaseURL, cfg.NobleToken != "")
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %v", err)
		}
	}()

	// Block until SIGINT/SIGTERM, then shut down gracefully.
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	log.Println("shutting down…")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("shutdown: %v", err)
	}
}

// logRequests is a minimal access log. Swap for slog if structured logs
// become useful.
func logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		log.Printf("%s %s %s", r.Method, r.URL.Path, time.Since(start))
	})
}
