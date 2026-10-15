#!/bin/sh
# Deploy a page to HA /config/www and point a panel dashboard at the new version.
# Usage: ./deploy.sh [page.html] [dashboard url_path] [title] [view path]   (defaults: cozyla.html → Cozyla v2, view home)
# HA serves /local/* with a 31-day cache, so the ?v= hash forces devices to fetch the new file.
set -e
cd "$(dirname "$0")"
ha() { node --env-file=../.env ha.mjs "$1"; }
f=${1:-cozyla.html} dash=${2:-dashboard-cozyla-v2} title=${3:-Cozyla v2} view=${4:-home}

# Companion modules (canopy-scene.js for canopy.html) ship alongside, renamed .html: file_write JSON-wraps any other
# extension. The page fetches them with its own ?v=, so one hash covers all files.
files="$f $(ls "${f%.html}"-*.js 2>/dev/null || true)"
v=$(cat $files deploy.sh | shasum | cut -c1-8) # deploy.sh too: a deploy fix must also re-bust device caches
remote() { case $1 in *.js) echo "${1%.js}.html" ;; *) echo "$1" ;; esac; }
for x in $files; do
  ha "$(jq -nc --arg f "$(remote "$x")" --arg c "$(base64 < "$x")" '{type:"call_service",domain:"shell_command",service:"file_write",service_data:{filename:$f,directory:"/config/www",content:$c},return_response:true}')" >/dev/null
done
# Point only the target view at the page (keeping its title/visibility); create it first if missing. Other views are kept.
# Only a dashboard with no saved config may start from empty; any other read failure would save away every other view.
cur=$(ha "$(jq -nc --arg d "$dash" '{type:"lovelace/config",url_path:$d}')" 2>&1) || case $cur in
  *config_not_found*) cur='{}' ;;
  *) echo "can't read $dash config, not saving: $cur" >&2; exit 1 ;;
esac
ha "$(printf "%s" "$cur" | jq -c --arg u "/local/$f?v=$v" --arg d "$dash" --arg t "$title" --arg p "$view" '
  {type:"panel",cards:[{type:"iframe",url:$u,aspect_ratio:"177.78%"}]} as $panel
  | (.views // []) as $vs
  | {type:"lovelace/config/save",url_path:$d,config:(. + {title:$t,views:(
      if any($vs[]; .path == $p) then $vs | map(if .path == $p then (del(.sections, .background) + $panel) else . end)
      else [{title:"Home",path:$p} + $panel] + $vs end)})}')" >/dev/null

for x in $files; do
  node --env-file=../.env -e 'const r = await fetch(process.env.HA_URL + "/local/" + process.argv[1]); process.stdout.write(await r.text())' "$(remote "$x")?v=$v" | cmp -s - "$x"
done
echo "deployed: /local/$f?v=$v → $dash"
