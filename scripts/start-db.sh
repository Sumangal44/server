#!/bin/bash

# Start the local MySQL / MariaDB server (idempotent).
# Uses the Homebrew MySQL installation, falling back to any running mysqld.

MYSQL_BIN=""
for candidate in \
  /opt/homebrew/opt/mysql/bin/mysqld \
  /usr/local/mysql/bin/mysqld \
  "$(command -v mysqld)"; do
  if [ -x "$candidate" ]; then
    MYSQL_BIN="$candidate"
    break
  fi
done

if [ -z "$MYSQL_BIN" ]; then
  echo "✗ Could not find mysqld binary"
  exit 1
fi

if pgrep -f "mysqld" > /dev/null; then
  echo "✓ MySQL is already running"
else
  echo "Starting MySQL..."
  "$MYSQL_BIN" --datadir=/opt/homebrew/var/mysql > /tmp/mysql-start.log 2>&1 &
  sleep 8
fi

if pgrep -f "mysqld" > /dev/null; then
  echo "✓ MySQL process is running"
else
  echo "✗ MySQL failed to start"
  tail -30 /tmp/mysql-start.log
  exit 1
fi

if lsof -nP -iTCP:3306 -sTCP:LISTEN > /dev/null 2>&1; then
  echo "✓ MySQL is listening on port 3306"
else
  echo "⚠ MySQL process is running, but port 3306 is not open"
fi

echo
echo "================================"
echo "MySQL is ready."
echo "================================"
echo
echo "Connect:"
echo "  mysql -u root -p"
echo
echo "Backend (MySQL mode):"
echo "  DB_TYPE=mysql MYSQL_HOST=127.0.0.1 MYSQL_PORT=3306"
echo "  MYSQL_USER=<user> MYSQL_PASSWORD=<password> MYSQL_DATABASE=<db>"
