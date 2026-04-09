#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
ENV_FILE=${ENV_FILE:-"$ROOT_DIR/.env.production"}
EXAMPLE_FILE="$ROOT_DIR/.env.production.example"
COMPOSE_FILE="$ROOT_DIR/compose.prod.yaml"

require_command() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "[one-click] missing required command: $1"
    exit 1
  }
}

random_url_safe() {
  length=$1
  python3 - "$length" <<'PY'
import secrets
import string
import sys

length = int(sys.argv[1])
alphabet = string.ascii_letters + string.digits + "._-"
print("".join(secrets.choice(alphabet) for _ in range(length)))
PY
}

get_env_value() {
  key=$1
  if [ ! -f "$ENV_FILE" ]; then
    printf '%s' ""
    return
  fi

  value=$(sed -n "s/^${key}=//p" "$ENV_FILE" | tail -n 1 || true)
  value=${value#\"}
  value=${value%\"}
  printf '%s' "$value"
}

set_env_value() {
  key=$1
  value=$2
  escaped=$(printf '%s' "$value" | sed 's/[\/&]/\\&/g')

  if grep -q "^${key}=" "$ENV_FILE"; then
    sed -i "s/^${key}=.*/${key}=\"${escaped}\"/" "$ENV_FILE"
  else
    printf '\n%s="%s"\n' "$key" "$value" >>"$ENV_FILE"
  fi
}

ensure_env_file() {
  if [ -f "$ENV_FILE" ]; then
    return
  fi

  cp "$EXAMPLE_FILE" "$ENV_FILE"
  echo "[one-click] created $ENV_FILE from $EXAMPLE_FILE"
}

ensure_git_synced() {
  if [ ! -d "$ROOT_DIR/.git" ]; then
    echo "[one-click] .git not found, skip git pull"
    return
  fi

  if [ "${SKIP_GIT_PULL:-0}" = "1" ]; then
    echo "[one-click] SKIP_GIT_PULL=1, skip git pull"
    return
  fi

  current_branch=$(git -C "$ROOT_DIR" rev-parse --abbrev-ref HEAD)
  target_branch=${DEPLOY_BRANCH:-$current_branch}

  echo "[one-click] pulling latest code from origin/$target_branch"
  git -C "$ROOT_DIR" fetch origin "$target_branch" --prune
  git -C "$ROOT_DIR" checkout "$target_branch"
  git -C "$ROOT_DIR" pull --ff-only origin "$target_branch"
}

ensure_secret_values() {
  postgres_password=$(get_env_value "POSTGRES_PASSWORD")
  if [ -z "$postgres_password" ] || [ "$postgres_password" = "change-this-postgres-password" ]; then
    postgres_password=$(random_url_safe 28)
    set_env_value "POSTGRES_PASSWORD" "$postgres_password"
    echo "[one-click] generated POSTGRES_PASSWORD"
  fi

  auth_secret=$(get_env_value "AUTH_SECRET")
  if [ -z "$auth_secret" ] || [ "$auth_secret" = "replace-with-a-long-random-string" ]; then
    auth_secret=$(random_url_safe 48)
    set_env_value "AUTH_SECRET" "$auth_secret"
    echo "[one-click] generated AUTH_SECRET"
  fi
}

prompt_superadmin_password() {
  if [ -n "${DEPLOY_SUPERADMIN_PASSWORD:-}" ]; then
    printf '%s' "$DEPLOY_SUPERADMIN_PASSWORD"
    return
  fi

  if [ ! -t 0 ]; then
    echo "[one-click] missing DEPLOY_SUPERADMIN_PASSWORD in non-interactive mode"
    exit 1
  fi

  printf '[one-click] enter superadmin password: ' >&2
  stty -echo
  IFS= read -r password
  stty echo
  printf '\n' >&2

  if [ -z "$password" ]; then
    echo "[one-click] superadmin password cannot be empty"
    exit 1
  fi

  printf '%s' "$password"
}

generate_superadmin_hash() {
  password=$1

  docker run --rm node:20-bookworm-slim node -e 'const { randomBytes, scryptSync } = require("node:crypto"); const password = process.argv[1]; const salt = randomBytes(16); const key = scryptSync(password, salt, 64); console.log("scrypt:" + salt.toString("hex") + ":" + key.toString("hex"));' "$password"
}

ensure_superadmin_values() {
  username=$(get_env_value "AUTH_SUPERADMIN_USERNAME")
  if [ -z "$username" ]; then
    username=${DEPLOY_SUPERADMIN_USERNAME:-superadmin}
    set_env_value "AUTH_SUPERADMIN_USERNAME" "$username"
    echo "[one-click] set AUTH_SUPERADMIN_USERNAME=$username"
  fi

  name=$(get_env_value "AUTH_SUPERADMIN_NAME")
  if [ -z "$name" ]; then
    set_env_value "AUTH_SUPERADMIN_NAME" "ZensDaZi Superadmin"
  fi

  email=$(get_env_value "AUTH_SUPERADMIN_EMAIL")
  if [ -z "$email" ]; then
    set_env_value "AUTH_SUPERADMIN_EMAIL" "${username}@internal.zensdazi.local"
  fi

  password_hash=$(get_env_value "AUTH_SUPERADMIN_PASSWORD_HASH")
  if [ -z "$password_hash" ] || [ "$password_hash" = "scrypt:<salt-hex>:<derived-key-hex>" ]; then
    password=$(prompt_superadmin_password)
    password_hash=$(generate_superadmin_hash "$password")
    set_env_value "AUTH_SUPERADMIN_PASSWORD_HASH" "$password_hash"
    echo "[one-click] generated AUTH_SUPERADMIN_PASSWORD_HASH"
  fi
}

ensure_auth_url() {
  auth_url=$(get_env_value "AUTH_URL")

  if [ -n "${DEPLOY_AUTH_URL:-}" ]; then
    set_env_value "AUTH_URL" "$DEPLOY_AUTH_URL"
    return
  fi

  if [ -z "$auth_url" ] || [ "$auth_url" = "http://localhost:3000" ]; then
    server_ip=$(hostname -I 2>/dev/null | awk '{print $1}' || true)
    app_port=$(get_env_value "APP_PORT")
    app_port=${app_port:-3000}

    if [ -n "$server_ip" ]; then
      set_env_value "AUTH_URL" "http://${server_ip}:${app_port}"
      echo "[one-click] set AUTH_URL=http://${server_ip}:${app_port}"
    fi
  fi
}

compose() {
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

wait_for_ready() {
  auth_url=$(get_env_value "AUTH_URL")
  app_port=$(get_env_value "APP_PORT")
  app_port=${app_port:-3000}
  ready_url="${auth_url:-http://127.0.0.1:${app_port}}/api/ready"

  echo "[one-click] waiting for $ready_url"

  attempts=0
  while [ "$attempts" -lt 30 ]; do
    if curl -fsS "$ready_url" >/dev/null 2>&1; then
      echo "[one-click] app is ready"
      return
    fi

    attempts=$((attempts + 1))
    sleep 2
  done

  echo "[one-click] app did not become ready in time"
  compose ps
  exit 1
}

print_summary() {
  auth_url=$(get_env_value "AUTH_URL")
  username=$(get_env_value "AUTH_SUPERADMIN_USERNAME")
  echo "[one-click] deployment completed"
  echo "[one-click] app url: ${auth_url:-http://localhost:3000}"
  echo "[one-click] admin username: $username"
  echo "[one-click] env file: $ENV_FILE"
}

main() {
  require_command docker
  require_command curl
  require_command git
  require_command python3

  ensure_git_synced
  ensure_env_file
  ensure_secret_values
  ensure_superadmin_values
  ensure_auth_url

  echo "[one-click] starting production stack"
  compose up -d --build --wait
  wait_for_ready
  print_summary
}

main "$@"
