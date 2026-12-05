#!/bin/sh
# Review-image runtime shim. The local acceptance check supplies a
# DATABASE_URL that points at localhost:5432. Inside a podman container that
# address is the container itself, while the seeded Postgres runs on the host.
# Rewrite only that local loopback form to podman's host alias. A cloud
# DATABASE_URL never matches and passes through untouched.
set -e
case "${DATABASE_URL:-}" in
  *@localhost:5432/*|*@127.0.0.1:5432/*)
    if getent hosts host.containers.internal >/dev/null 2>&1; then
      DATABASE_URL=$(printf '%s' "$DATABASE_URL" | sed -E 's#@(localhost|127\.0\.0\.1):5432/#@host.containers.internal:5432/#')
      export DATABASE_URL
      echo "review: DATABASE_URL points at host.containers.internal"
    fi
    ;;
esac
exec "$@"
