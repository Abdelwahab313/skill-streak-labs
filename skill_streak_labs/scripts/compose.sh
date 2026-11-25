#!/usr/bin/env sh
# Build a self-contained copy of one track: symlinks into common/ are
# dereferenced so dist/<stack>/ can be zipped and sent on its own.
#
# Usage: scripts/compose.sh go|node|ruby [out_dir]
set -eu

stack=${1:?usage: compose.sh go|node|ruby [out_dir]}
here=$(cd "$(dirname "$0")/.." && pwd)
out=${2:-"$here/dist/$stack"}

[ -d "$here/$stack" ] || { echo "no such track: $stack" >&2; exit 1; }

rm -rf "$out"
mkdir -p "$out"
# -L follows symlinks and copies the target content; node_modules and dist are rebuilt by the reader.
rsync -aL --exclude node_modules --exclude dist "$here/$stack/" "$out/"

echo "composed $stack -> $out"
