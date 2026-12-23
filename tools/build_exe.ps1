# Builds dist/poe2-companion.exe: one windowed exe (no console) with the UI, data and icon inside.
# Needs Go 1.27+. The icon/manifest resource (rsrc_windows_amd64.syso) is regenerated when
# go-winres is installed:  go install github.com/tc-hib/go-winres@latest
# -Version 1.2.3 goes into the exe properties, the page and the User-Agent; without it the default of the code stays.
param([string]$Out = "dist/poe2-companion.exe", [string]$Version = "")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
if ($Version -and $Version -notmatch "^\d+\.\d+\.\d+$") { throw "version must look like 1.2.3" }

if (Get-Command go-winres -ErrorAction SilentlyContinue) {
    $ver = if ($Version) { "--file-version", "$Version.0", "--product-version", "$Version.0" } else { @() }
    go-winres make --in winres/winres.json --out rsrc --arch amd64 @ver
    if ($LASTEXITCODE) { throw "go-winres failed" }
}
if (-not (Test-Path rsrc_windows_amd64.syso)) { throw "rsrc_windows_amd64.syso is missing: install go-winres and run again" }

# -mod=mod: the vendor/ folder here holds third-party data, not Go modules
$env:GOFLAGS = "-mod=mod"
$env:GOOS = "windows"; $env:GOARCH = "amd64"; $env:CGO_ENABLED = "0"
go test ./internal/...
if ($LASTEXITCODE) { throw "tests failed" }
New-Item -ItemType Directory -Force (Split-Path $Out) | Out-Null
$ld = "-H=windowsgui -s -w"
if ($Version) { $ld += " -X github.com/RockyRoketto/PoE2-leveling-companion/internal/helper.Version=$Version" }
go build -trimpath -ldflags $ld -o $Out .
if ($LASTEXITCODE) { throw "build failed" }
"{0}: {1:N1} MB" -f $Out, ((Get-Item $Out).Length / 1MB)
