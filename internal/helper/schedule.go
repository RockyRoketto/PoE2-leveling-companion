package helper

import (
	"context"
	"time"
)

const checkEvery = 6 * time.Hour

var retryAfter = []time.Duration{time.Minute, 5 * time.Minute, 30 * time.Minute}

// repeat runs f now and then every checkEvery; after a failure (no network yet) it comes back sooner.
func repeat(ctx context.Context, f func() bool) {
	fails := 0
	for {
		wait := checkEvery
		if f() {
			fails = 0
		} else {
			wait = retryAfter[min(fails, len(retryAfter)-1)]
			fails++
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(wait):
		}
	}
}
