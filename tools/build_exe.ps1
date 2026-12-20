# Builds dist/poe2-companion.exe: one windowed exe (no console) with the UI, data and icon inside.
# Needs Go 1.27+. The icon/manifest resource (rsrc_windows_amd64.syso) is regenerated when
# go-winres is installed:  go install github.com/tc-hib/go-winres@latest
param([string]$Out = "dist/poe2-companion.exe")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

if (Get-Command go-winres -ErrorAction SilentlyContinue) {
    go-winres make --in winres/winres.json --out rsrc --arch amd64
    if ($LASTEXITCODE) { throw "go-winres failed" }
}
if (-not (Test-Path rsrc_windows_amd64.syso)) { throw "rsrc_windows_amd64.syso is missing: install go-winres and run again" }

# -mod=mod: the vendor/ folder here holds third-party data, not Go modules
$env:GOFLAGS = "-mod=mod"
$env:GOOS = "windows"; $env:GOARCH = "amd64"; $env:CGO_ENABLED = "0"
go test ./internal/...
if ($LASTEXITCODE) { throw "tests failed" }
New-Item -ItemType Directory -Force (Split-Path $Out) | Out-Null
go build -trimpath -ldflags "-H=windowsgui -s -w" -o $Out .
if ($LASTEXITCODE) { throw "build failed" }
"{0}: {1:N1} MB" -f $Out, ((Get-Item $Out).Length / 1MB)
