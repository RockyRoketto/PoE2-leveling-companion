package main

import "embed"

// The whole UI, the data pack and the sample builds travel inside the exe.
//
//go:embed app data builds
var embedded embed.FS
