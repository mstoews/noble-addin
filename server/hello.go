package main

import (
	"encoding/json"
	"net/http"
	"time"
)

type helloResponse struct {
	OK     bool      `json:"ok"`
	Server string    `json:"server"`
	Time   time.Time `json:"time"`
}

// helloHandler is a trivial probe. The add-in hits this to prove it can
// reach its server.
func helloHandler(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(helloResponse{
		OK:     true,
		Server: "noble-addin",
		Time:   time.Now().UTC(),
	})
}
