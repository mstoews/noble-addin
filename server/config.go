package main

import (
	"os"
)

// Config holds all runtime configuration, populated from environment
// variables. Defaults are tuned for local dev.
type Config struct {
	BindAddr     string // interface to bind (default 127.0.0.1 — loopback only)
	Port         string // TCP port
	AddinDir     string // directory served as static files
	PublicURL    string // public origin stamped into the manifest
	NobleBaseURL string // upstream noble-go-server root
	NobleToken   string // bearer token injected into proxied requests
}

func Load() Config {
	return Config{
		BindAddr:     envOr("BIND_ADDR", "127.0.0.1"),
		Port:         envOr("PORT", "8000"),
		AddinDir:     envOr("ADDIN_DIR", "../addin/dist"),
		PublicURL:    envOr("PUBLIC_URL", "https://addin.localhost"),
		NobleBaseURL: envOr("NOBLE_BASE_URL", "http://localhost:8080"),
		NobleToken:   os.Getenv("NOBLE_TOKEN"),
	}
}

func (c Config) Listen() string { return c.BindAddr + ":" + c.Port }

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
