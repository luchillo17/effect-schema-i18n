import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { promisify } from "node:util"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { createRequire } from "node:module"

const execute = promisify(execFile)
const run = async (command, args, cwd = process.cwd()) =>
  (await execute(command, args, { cwd, encoding: "utf8" })).stdout
const npm = (args, cwd) => run(process.execPath, [process.env.npm_execpath, ...args], cwd)
const registry = "--registry=https://registry.npmjs.org"
const published = JSON.parse(await npm(["view", "effect", "versions", "--json", registry]))
  .filter(v => /^4\.\d+\.\d+$/.test(v))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
assert.ok(published.includes("4.0.0") && published.includes("4.2.1"))
const quick = ["4.0.0", "4.0.6", "4.1.7", "4.2.1", published.at(-1)]
const versions = process.argv.includes("--all") ? published : [...new Set(quick)]
const probe = process.argv.includes("--probe")
const tsc = resolve("node_modules/typescript/bin/tsc")
const nodeTypes = JSON.parse(readFileSync("node_modules/@types/node/package.json")).version
const root = mkdtempSync(join(tmpdir(), "schema-i18n-"))

async function check(version, tarball) {
  const dir = join(root, version)
  cpSync("test", join(dir, "test"), { recursive: true })
  for (const file of readdirSync(join(dir, "test"), { recursive: true })) {
    if (!file.endsWith(".ts")) continue
    const path = join(dir, "test", file)
    writeFileSync(path, readFileSync(path, "utf8").replaceAll(/"(\.\.\/)+src\/index\.ts"/g, '"effect-schema-i18n"'))
  }
  const manifest = join(dir, "package.json")
  writeFileSync(manifest, JSON.stringify({ private: true, type: "module" }))
  await npm(["install", "--ignore-scripts", "--no-audit", "--no-fund", registry,
    probe ? "--legacy-peer-deps" : "--strict-peer-deps",
    tarball, "effect@" + version, "@types/node@" + nodeTypes], dir)
  const consumer = createRequire(manifest)
  const library = createRequire(consumer.resolve("effect-schema-i18n"))
  assert.equal(library.resolve("effect/Schema"), consumer.resolve("effect/Schema"))
  const resolved = consumer("effect/package.json").version
  assert.equal(resolved, version)
  console.log("Resolved Effect", resolved)
  await run(process.execPath, [tsc, "--strict", "--module", "nodenext", "--target", "es2022",
    "--rewriteRelativeImportExtensions", "--outDir", "compiled", "test/types.ts", "test/validation.test.ts"], dir)
  const result = await run(process.execPath, ["--test", "compiled/validation.test.js"], dir)
  console.log(resolved, result.split("\n").filter(line => line.includes("pass ")).join("\n"))
}

try {
  const [pack] = JSON.parse(await npm(["pack", "--json", "--pack-destination", root]))
  assert.ok(pack.files.every(({ path }) => /^(dist\/|README.md$|package.json$)/.test(path)))
  const failures = []
  // Bound parallel TypeScript processes and keep peer resolution independent.
  const queue = versions.values()
  async function worker() {
    for (const version of queue) {
      try {
        await check(version, join(root, pack.filename))
      } catch (error) {
        failures.push(version)
        console.error(version, error.message, error.stdout)
      }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  console.log(probe ? "Peer-free probe" : "Strict peers", { versions, failures })
  if (failures.length) process.exitCode = 1
} finally {
  rmSync(root, { recursive: true, force: true })
}
