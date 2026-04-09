param(
  [string]$DeployBranch = "",
  [string]$DeployAuthUrl = "",
  [string]$DeploySuperadminUsername = "",
  [string]$DeploySuperadminPassword = ""
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
$EnvFile = if ($env:ENV_FILE) { $env:ENV_FILE } else { Join-Path $RootDir ".env.production" }
$ExampleFile = Join-Path $RootDir ".env.production.example"
$ComposeFile = Join-Path $RootDir "compose.prod.yaml"

function Require-Command {
  param([string]$CommandName)

  if (-not (Get-Command $CommandName -ErrorAction SilentlyContinue)) {
    throw "[one-click] missing required command: $CommandName"
  }
}

function Get-RandomUrlSafe {
  param([int]$Length)

  $alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-".ToCharArray()
  -join (1..$Length | ForEach-Object { $alphabet[(Get-Random -Minimum 0 -Maximum $alphabet.Length)] })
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

function Set-EnvValue {
  param(
    [string]$Key,
    [string]$Value
  )

  $content = if (Test-Path $EnvFile) { Get-Content $EnvFile } else { @() }
  $line = "$Key=`"$Value`""

  if ($content | Where-Object { $_ -match "^$Key=" }) {
    $content = $content | ForEach-Object {
      if ($_ -match "^$Key=") { $line } else { $_ }
    }
  } else {
    $content += ""
    $content += $line
  }

  Set-Content $EnvFile $content
}

function Ensure-EnvFile {
  if (Test-Path $EnvFile) {
    return
  }

  Copy-Item $ExampleFile $EnvFile
  Write-Host "[one-click] created $EnvFile from $ExampleFile"
}

function Ensure-GitSynced {
  if (-not (Test-Path (Join-Path $RootDir ".git"))) {
    Write-Host "[one-click] .git not found, skip git pull"
    return
  }

  if ($env:SKIP_GIT_PULL -eq "1") {
    Write-Host "[one-click] SKIP_GIT_PULL=1, skip git pull"
    return
  }

  $currentBranch = git -C $RootDir rev-parse --abbrev-ref HEAD
  $targetBranch = if ($DeployBranch) { $DeployBranch } else { $currentBranch.Trim() }

  Write-Host "[one-click] pulling latest code from origin/$targetBranch"
  git -C $RootDir fetch origin $targetBranch --prune
  git -C $RootDir checkout $targetBranch
  git -C $RootDir pull --ff-only origin $targetBranch
}

function Ensure-SecretValues {
  $postgresPassword = Get-EnvValue "POSTGRES_PASSWORD"
  if ([string]::IsNullOrWhiteSpace($postgresPassword) -or $postgresPassword -eq "change-this-postgres-password") {
    Set-EnvValue "POSTGRES_PASSWORD" (Get-RandomUrlSafe 28)
    Write-Host "[one-click] generated POSTGRES_PASSWORD"
  }

  $authSecret = Get-EnvValue "AUTH_SECRET"
  if ([string]::IsNullOrWhiteSpace($authSecret) -or $authSecret -eq "replace-with-a-long-random-string") {
    Set-EnvValue "AUTH_SECRET" (Get-RandomUrlSafe 48)
    Write-Host "[one-click] generated AUTH_SECRET"
  }
}

function Read-SuperadminPassword {
  if ($DeploySuperadminPassword) {
    return $DeploySuperadminPassword
  }

  $secure = Read-Host "[one-click] enter superadmin password" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)

  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  }
}

function New-SuperadminPasswordHash {
  param([string]$Password)

  docker run --rm node:20-bookworm-slim node -e "const { randomBytes, scryptSync } = require('node:crypto'); const password = process.argv[1]; const salt = randomBytes(16); const key = scryptSync(password, salt, 64); console.log('scrypt:' + salt.toString('hex') + ':' + key.toString('hex'));" $Password
}

function Ensure-SuperadminValues {
  $username = Get-EnvValue "AUTH_SUPERADMIN_USERNAME"
  if ([string]::IsNullOrWhiteSpace($username)) {
    $username = if ($DeploySuperadminUsername) { $DeploySuperadminUsername } else { "superadmin" }
    Set-EnvValue "AUTH_SUPERADMIN_USERNAME" $username
    Write-Host "[one-click] set AUTH_SUPERADMIN_USERNAME=$username"
  }

  if ([string]::IsNullOrWhiteSpace((Get-EnvValue "AUTH_SUPERADMIN_NAME"))) {
    Set-EnvValue "AUTH_SUPERADMIN_NAME" "ZensDaZi Superadmin"
  }

  if ([string]::IsNullOrWhiteSpace((Get-EnvValue "AUTH_SUPERADMIN_EMAIL"))) {
    Set-EnvValue "AUTH_SUPERADMIN_EMAIL" "$username@internal.zensdazi.local"
  }

  $passwordHash = Get-EnvValue "AUTH_SUPERADMIN_PASSWORD_HASH"
  if ([string]::IsNullOrWhiteSpace($passwordHash) -or $passwordHash -eq "scrypt:<salt-hex>:<derived-key-hex>") {
    $password = Read-SuperadminPassword
    if ([string]::IsNullOrWhiteSpace($password)) {
      throw "[one-click] superadmin password cannot be empty"
    }
    Set-EnvValue "AUTH_SUPERADMIN_PASSWORD_HASH" ((New-SuperadminPasswordHash $password).Trim())
    Write-Host "[one-click] generated AUTH_SUPERADMIN_PASSWORD_HASH"
  }
}

function Ensure-AuthUrl {
  if ($DeployAuthUrl) {
    Set-EnvValue "AUTH_URL" $DeployAuthUrl
    return
  }

  $authUrl = Get-EnvValue "AUTH_URL"
  if ([string]::IsNullOrWhiteSpace($authUrl) -or $authUrl -eq "http://localhost:3000") {
    $appPort = Get-EnvValue "APP_PORT"
    if ([string]::IsNullOrWhiteSpace($appPort)) {
      $appPort = "3000"
    }

    $hostAddress = (
      Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
        Select-Object -First 1 -ExpandProperty IPAddress
    )

    if ($hostAddress) {
      Set-EnvValue "AUTH_URL" "http://$hostAddress`:$appPort"
      Write-Host "[one-click] set AUTH_URL=http://$hostAddress`:$appPort"
    }
  }
}

function Invoke-Compose {
  param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$Args
  )

  & docker compose --env-file $EnvFile -f $ComposeFile @Args
}

function Wait-ForReady {
  $authUrl = Get-EnvValue "AUTH_URL"
  $appPort = Get-EnvValue "APP_PORT"
  if ([string]::IsNullOrWhiteSpace($appPort)) {
    $appPort = "3000"
  }
  if ([string]::IsNullOrWhiteSpace($authUrl)) {
    $authUrl = "http://127.0.0.1:$appPort"
  }

  $readyUrl = "$authUrl/api/ready"
  Write-Host "[one-click] waiting for $readyUrl"

  for ($i = 0; $i -lt 30; $i++) {
    try {
      $response = Invoke-WebRequest -Uri $readyUrl -UseBasicParsing -TimeoutSec 5
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 300) {
        Write-Host "[one-click] app is ready"
        return
      }
    } catch {
      Start-Sleep -Seconds 2
    }
  }

  Invoke-Compose ps
  throw "[one-click] app did not become ready in time"
}

Require-Command docker
Require-Command git

Ensure-GitSynced
Ensure-EnvFile
Ensure-SecretValues
Ensure-SuperadminValues
Ensure-AuthUrl

Write-Host "[one-click] starting production stack"
Invoke-Compose up -d --build --wait
Wait-ForReady

Write-Host "[one-click] deployment completed"
Write-Host "[one-click] app url: $(Get-EnvValue "AUTH_URL")"
Write-Host "[one-click] admin username: $(Get-EnvValue "AUTH_SUPERADMIN_USERNAME")"
Write-Host "[one-click] env file: $EnvFile"
