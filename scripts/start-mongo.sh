#!/bin/bash

# Start the local MongoDB server (idempotent).
# Uses the Homebrew-style mongod binary installed at /Users/sumu/mongodb-macos-aarch64--9.0.8

MONGOD="/Users/sumu/mongodb-macos-aarch64--9.0.8/bin/mongod"

if pgrep -f mongod > /dev/null; then
  echo "✓ MongoDB is already running"
else
  echo "Starting MongoDB..."
  mkdir -p /Users/sumu/mongodb-data
  "$MONGOD" --dbpath /Users/sumu/mongodb-data --port 27017 --bind_ip 127.0.0.1 > /tmp/mongo-start.log 2>&1 &
  sleep 10
fi

if pgrep -f mongod > /dev/null; then
  echo "✓ MongoDB process is running"
else
  echo "✗ MongoDB failed to start"
  tail -30 /tmp/mongo-start.log
  exit 1
fi

if (exec 3<>/dev/tcp/127.0.0.1/27017) 2>/dev/null; then
  echo "✓ MongoDB is listening on port 27017"
else
  echo "⚠ MongoDB process is running, but port 27017 is not open"
fi

echo
echo "================================"
echo "MongoDB is ready."
echo "================================"
echo
echo "Connect:"
echo "  mongosh --host 127.0.0.1 --port 27017 --eval 'db.runCommand({ ping: 1 })'"
echo
echo "Backend (MongoDB):"
echo "  Coming soon — wire a MongoDB client (e.g. mongodb driver) into src/lib/db.ts"
