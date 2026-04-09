param(
  [ValidateSet("init-env", "up", "down", "restart", "logs", "ps", "config")]
  [string]$Command = "up"
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
$EnvFile = if ($env:ENV_FILE) { $env:ENV_FILE } else { Join-Path $RootDir ".env.production" }
$ExampleFile = Join-Path $RootDir ".env.production.example"
$ComposeFile = Join-Path $RootDir "compose.prod.yaml"

function Invoke-Compose {
  param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$Args
  )

  & docker compose --env-file $EnvFile -f $ComposeFile @Args
}

function Get-EnvValue {
  param([string]$Key)

  if (-not (Test-Path $EnvFile)) {
    return ""
  }

  $line = Get-Content $EnvFile | Where-Object { $_ -match "^$Key=" } | Select-Object -Last 1
  if (-not $line) {
    return ""
  }

  $value = $line.Substring($Key.Length + 1).Trim()
  if ($value.StartsWith('"') -and $value.EndsWith('"')) {
    $value = $value.Substring(1, $value.Length - 2)
  }

  return $value
}

function Ensure-EnvFile {
  if (Test-Path $EnvFile) {
    return
  }

  Copy-Item $ExampleFile $EnvFile
  Write-Host "[deploy] created $EnvFile from $ExampleFile"
  throw "[deploy] edit $EnvFile, then rerun the deploy command"
}

function Require-EnvValue {
  param(
    [string]$Key,
    [string]$Label
  )

  $value = Get-EnvValue $Key
  if ([string]::IsNullOrWhiteSpace($value)) {
    throw "[deploy] missing required value: $Label ($Key)"
  }
}

function Reject-Placeholder {
  param(
    [string]$Key,
    [string]$BadValue,
    [string]$Message
  )

  $value = Get-EnvValue $Key
  if ($value -eq $BadValue) {
    throw "[deploy] $Message"
  }
}

function Validate-Env {
  Require-EnvValue "POSTGRES_PASSWORD" "database password"
  Require-EnvValue "AUTH_SECRET" "Auth.js secret"
  Require-EnvValue "AUTH_SUPERADMIN_USERNAME" "superadmin username"
  Require-EnvValue "AUTH_SUPERADMIN_PASSWORD_HASH" "superadmin password hash"

  Reject-Placeholder "POSTGRES_PASSWORD" "change-this-postgres-password" "replace POSTGRES_PASSWORD in $EnvFile"
  Reject-Placeholder "AUTH_SECRET" "replace-with-a-long-random-string" "replace AUTH_SECRET in $EnvFile"
  Reject-Placeholder "AUTH_SUPERADMIN_PASSWORD_HASH" "scrypt:<salt-hex>:<derived-key-hex>" "replace AUTH_SUPERADMIN_PASSWORD_HASH in $EnvFile"

  $hashValue = Get-EnvValue "AUTH_SUPERADMIN_PASSWORD_HASH"
  if (-not $hashValue.StartsWith("scrypt:")) {
    throw "[deploy] AUTH_SUPERADMIN_PASSWORD_HASH must use the format scrypt:<salt-hex>:<derived-key-hex>"
  }
}

switch ($Command) {
  "init-env" {
    if (Test-Path $EnvFile) {
      Write-Host "[deploy] $EnvFile already exists"
      exit 0
    }

    Copy-Item $ExampleFile $EnvFile
    Write-Host "[deploy] created $EnvFile"
  }
  "up" {
    Ensure-EnvFile
    Validate-Env
    Invoke-Compose up -d --build --wait
  }
  "restart" {
    Ensure-EnvFile
    Validate-Env
    Invoke-Compose up -d --build --wait
  }
  "down" {
    Ensure-EnvFile
    Invoke-Compose down
  }
  "logs" {
    Ensure-EnvFile
    Invoke-Compose logs -f app db
  }
  "ps" {
    Ensure-EnvFile
    Invoke-Compose ps
  }
  "config" {
    Ensure-EnvFile
    Validate-Env
    Invoke-Compose config
  }
}
