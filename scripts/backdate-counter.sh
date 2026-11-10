#!/bin/sh
# Test helper for Maestro journey 14: moves every Counter's creation date on
# the booted simulator back N days (default 7), so earlier days exist to log.
set -e
DAYS=${1:-7}
DATA=$(xcrun simctl get_app_container booted com.jason.progresscounter data)
DB="$DATA/Documents/SQLite/counter.db"
NEW=$(date -v-"${DAYS}"d +%Y-%m-%d)
sqlite3 "$DB" "UPDATE counters SET anchor_date = '$NEW', created_at = created_at - $DAYS * 86400000;"
echo "anchor_date -> $NEW"
