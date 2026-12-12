#!/bin/sh
set -eu
# Railway mounts the volume at runtime. Give the service user its root.
install -d -m 0700 -o node -g node /data
umask 077
exec setpriv --reuid=node --regid=node --init-groups --no-new-privs "$@"
