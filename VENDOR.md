# Effect source reference

[Effect-TS/effect](https://github.com/Effect-TS/effect/tree/97bb35b0d030a3423dd7ddb3517adfe7a1e4592b)
tag `effect@4.2.1` points to commit `97bb35b0d030a3423dd7ddb3517adfe7a1e4592b`.
The complete Git tree is `43a90470e6832a8dd642d24c09e2f0c5e3a1005b`.
Keep upstream licenses, documentation, tests, hidden files and file modes intact.
Read the snapshot for context only. Always run the installed npm dependency.

## Verify or update

From the repository root in a clean checkout, fetch the public tag and verify
the commit independently of its name. For an update, substitute the reviewed
tag and commit, then run the replacement commands before checking parity.

```sh
set -eu
tag=effect@4.2.1
pin=97bb35b0d030a3423dd7ddb3517adfe7a1e4592b
git fetch --no-tags --depth=1 https://github.com/Effect-TS/effect.git "refs/tags/$tag"
test "$(git rev-parse 'FETCH_HEAD^{commit}')" = "$pin"
tree=$(git rev-parse "$pin^{tree}")
echo "$tree"

# Only for a deliberate update on a clean branch, uncomment both lines.
# git rm -qr -- vendor/effect
# git read-tree --prefix=vendor/effect/ -u "$tree"

test "$(git write-tree --prefix=vendor/effect/)" = "$tree"
git diff --exit-code -- vendor/effect
test -z "$(git ls-files --others -- vendor/effect)"
# After committing, verify the recorded subtree too.
test "$(git rev-parse HEAD:vendor/effect)" = "$tree"
```

Matching tree IDs verify all tracked paths, modes and blob bytes. The other
checks detect unstaged changes and extra files. No upstream history is merged.
Update the pin and tree here, review compatibility with the installed version
and repeat the library checks before accepting a new snapshot.

## Isolation

- npm has no workspaces. TypeScript includes only library, test and example
  roots. The test command targets `test/*.test.ts`. ESLint globally ignores
  this subtree. The package file list allows only `dist` plus npm's automatic
  metadata. Confirm with `npm pack --dry-run` after building.
- GitHub's [dependency graph rules](https://docs.github.com/en/code-security/reference/supply-chain-security/troubleshoot-dependabot/dependency-graph-errors)
  skip manifests under paths matching `(^|/)vendors?/`. The path itself
  qualifies. Git attributes mark the snapshot as vendored for Linguist and
  disable line-ending conversion.
- The root npm [version update job](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#exclude-paths)
  excludes only `vendor/effect/**` relative to the repository root. This
  setting controls version-update discovery. It does not suppress security
  alerts. The root manifest and lockfile, including Effect, remain in scope.
- Path matching and config scope can be checked locally. After merge, verify
  the default branch dependency graph and Dependabot job logs on GitHub.
  Expect the root npm dependencies and no snapshot manifests. Keep future
  dependency submissions scoped to the library as well.
