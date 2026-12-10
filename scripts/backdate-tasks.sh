#!/bin/sh
# Test helper for Maestro journey 21: moves today's task list on the booted
# simulator back one day, as if it had been planned yesterday, and marks every
# repeating task as last placed yesterday, so today's list starts fresh.
set -e
DATA=$(xcrun simctl get_app_container booted com.jason.progresscounter data)
DB="$DATA/Documents/SQLite/counter.db"
TODAY=$(date +%Y-%m-%d)
YESTERDAY=$(date -v-1d +%Y-%m-%d)
sqlite3 "$DB" "UPDATE day_tasks SET local_date = '$YESTERDAY', created_at = created_at - 86400000 WHERE local_date = '$TODAY';
UPDATE task_routines SET last_planned_date = '$YESTERDAY' WHERE last_planned_date = '$TODAY';"
echo "tasks $TODAY -> $YESTERDAY"
