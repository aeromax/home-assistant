#!/bin/sh
# Parse the lunch-menu PDFs listed in lunch.sources and publish the result to HA as /local/lunch-menu.html (JSON; file_write only
# takes .html files as-is) for canopy-school.html. Run again whenever the district posts a new month.
set -e
cd "$(dirname "$0")"
node lunch.mjs $(grep -v '^#' lunch.sources) > lunch-menu.json
node --env-file=../.env ha.mjs "$(jq -nc --arg c "$(base64 < lunch-menu.json)" '{type:"call_service",domain:"shell_command",service:"file_write",service_data:{filename:"lunch-menu.html",directory:"/config/www",content:$c},return_response:true}')" >/dev/null
node --env-file=../.env -e 'const r = await fetch(process.env.HA_URL + "/local/lunch-menu.html?t=" + Date.now()); process.stdout.write(await r.text())' | cmp -s - lunch-menu.json
echo "published: $(jq -r '[.students[]|length]|add' lunch-menu.json) lunch days"
