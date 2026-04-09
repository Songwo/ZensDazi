#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
ENV_FILE=${ENV_FILE:-"$ROOT_DIR/.env.production"}
EXAMPLE_FILE="$ROOT_DIR/.env.production.example"
COMPOSE_FILE="$ROOT_DIR/compose.prod.yaml"

usage() {
  cat <<EOF
Usage: sh docker/deploy.sh [command]

Commands:
  init-env   Create .env.production from the example file if it does not exist
  up         Build and start the production stack
  down       Stop the production stack
  restart    Rebuild and restart the production stack
  logs       Tail app/db logs
  ps         Show container status
  config     Render the final Docker Compose config
EOF
}

compose() {
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

get_env_value() {
  key=$1
  value=$(sed -n "s/^${key}=//p" "$ENV_FILE" | tail -n 1 || true)
  value=${value#\"}
  value=${value%\"}
  printf '%s' "$value"
}

ensure_env_file() {
  if [ -f "$ENV_FILE" ]; then
    return
  fi

  cp "$EXAMPLE_FILE" "$ENV_FILE"
  echo "[deploy] created $ENV_FILE from $EXAMPLE_FILE"
  echo "[deploy] edit $ENV_FILE, then rerun the deploy command"
  exit 1
}

require_env_value() {
  key=$1
  label=$2
  value=$(get_env_value "$key")

  if [ -z "$value" ]; then
    echo "[deploy] missing required value: $label ($key)"
    exit 1
  fi
}

reject_placeholder() {
  key=$1
  bad_value=$2
  message=$3
  value=$(get_env_value "$key")

  if [ "$value" = "$bad_value" ]; then
    echo "[deploy] $message"
    exit 1
  fi
}

validate_env() {
  require_env_value "POSTGRES_PASSWORD" "database password"
  require_env_value "AUTH_SECRET" "Auth.js secret"
  require_env_value "AUTH_SUPERADMIN_USERNAME" "superadmin username"
  require_env_value "AUTH_SUPERADMIN_PASSWORD_HASH" "superadmin password hash"

  reject_placeholder "POSTGRES_PASSWORD" "change-this-postgres-password" "replace POSTGRES_PASSWORD in $ENV_FILE"
  reject_placeholder "AUTH_SECRET" "replace-with-a-long-random-string" "replace AUTH_SECRET in $ENV_FILE"
  reject_placeholder "AUTH_SUPERADMIN_PASSWORD_HASH" "scrypt:<salt-hex>:<derived-key-hex>" "replace AUTH_SUPERADMIN_PASSWORD_HASH in $ENV_FILE"

  hash_value=$(get_env_value "AUTH_SUPERADMIN_PASSWORD_HASH")
  case "$hash_value" in
    scrypt:*) ;;
    *)
      echo "[deploy] AUTH_SUPERADMIN_PASSWORD_HASH must use the format scrypt:<salt-hex>:<derived-key-hex>"
      exit 1
      ;;
  esac
}

command_name=${1:-up}

case "$command_name" in
  init-env)
    if [ -f "$ENV_FILE" ]; then
      echo "[deploy] $ENV_FILE already exists"
      exit 0
    fi
    cp "$EXAMPLE_FILE" "$ENV_FILE"
    echo "[deploy] created $ENV_FILE"
    ;;
  up)
    ensure_env_file
    validate_env
    compose up -d --build --wait
    ;;
  restart)
    ensure_env_file
    validate_env
    compose up -d --build --wait
    ;;
  down)
    ensure_env_file
    compose down
    ;;
  logs)
    ensure_env_file
    compose logs -f app db
    ;;
  ps)
    ensure_env_file
    compose ps
    ;;
  config)
    ensure_env_file
    validate_env
    compose config
    ;;
  help|-h|--help)
    usage
    ;;
  *)
    echo "[deploy] unknown command: $command_name"
    usage
    exit 1
    ;;
esac
