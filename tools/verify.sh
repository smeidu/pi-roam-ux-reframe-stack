#!/bin/sh
# Check the committed snapshots without running code from the upstream repositories.
set -eu
cd "$(dirname "$0")/.."
test -z "$(git status --porcelain -- plugins sources.lock)" || { echo "Commit or set aside local plugin and lock changes first." >&2; exit 1; }
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
git init -q --bare "$scratch/upstream"
git ls-tree --name-only HEAD:plugins | LC_ALL=C sort > "$scratch/actual"
cut -d' ' -f1 sources.lock | LC_ALL=C sort > "$scratch/expected"
diff -u "$scratch/expected" "$scratch/actual"
while read -r repo commit; do
  echo "Checking $repo at $commit"
  git -C "$scratch/upstream" fetch -q --depth=1 --no-tags "https://github.com/smeidu/$repo.git" "$commit"
  test "$(git rev-parse "HEAD:plugins/$repo")" = "$(git -C "$scratch/upstream" rev-parse 'FETCH_HEAD^{tree}')" || {
    echo "$repo differs from its upstream tree" >&2
    exit 1
  }
  pi-roam plugin check "plugins/$repo"
done < sources.lock
pi-roam plugin check .
