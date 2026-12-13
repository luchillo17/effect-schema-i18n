# effect-schema-i18n

English and Spanish validation messages for Effect Schema. Create hooks per request or form and reuse the schema across locales. The library is ESM, has no UI or translation-provider dependency, and is private and unpublished.

**Supported Effect releases** — 4.0.0–4.0.7, 4.1.0–4.1.7 and 4.2.0–4.2.1.
The peer range covers these stable releases only. The development dependency
and read-only source snapshot stay at 4.2.1. Neither selects the consumer's version.

## Run from a clean checkout

Use Node.js 24 and npm. Tests and examples use Node's built-in TypeScript support.

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run example
```

The [runnable example](examples/validation.ts) imports the source directly. To try the package in another project, run `npm pack` after building and install the resulting tarball alongside a supported Effect release.

## Format an issue or validate a form

```ts
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as SchemaIssue from "effect/SchemaIssue"
import { makeHooks, toStandardSchemaV1 } from "effect-schema-i18n"

const profile = Schema.Struct({
  name: Schema.String,
  bio: Schema.String.check(Schema.isMaxLength(8)),
  contact: Schema.Struct({ age: Schema.Number })
})
const input = { bio: "Too many characters", contact: { age: "unknown" } }

const format = SchemaIssue.makeFormatterStandardSchemaV1(makeHooks("en"))
const decoded = Schema.decodeUnknownResult(profile, { errors: "all" })(input)
console.log(Result.match(decoded, {
  onFailure: error => format(error.issue).issues,
  onSuccess: () => []
}))

const form = toStandardSchemaV1(profile, makeHooks("es"))
console.log((await form["~standard"].validate(input)).issues)
// [
//   { path: ["name"], message: "Campo obligatorio." },
//   { path: ["bio"], message: "La longitud máxima es 8." },
//   { path: ["contact", "age"], message: "Se esperaba un número." }
// ]
```

Effect collects all errors by default in the Standard Schema adapter. For direct decoding, request `errors: "all"` as above. Effect handles paths, including numeric array indices, and successful decoding.

## Effect compatibility

Use the library's `toStandardSchemaV1(schema, hooks)` when sharing a schema.
It creates a fresh Effect schema from the same AST and delegates to
`Schema.toStandardSchemaV1`. The result exposes Standard Schema validation
with the original encoded and decoded types. Keep the original schema for
schema-specific methods. Direct formatting still uses
`SchemaIssue.makeFormatterStandardSchemaV1(makeHooks(locale))`.

| Published versions tested | Native behavior |
| --- | --- |
| 4.0.0–4.0.5 | The native adapter mutates its receiver and reuses the first validator. The default check hook prefers inner messages. An explicit filter override ends traversal at the filter, so paths below that override can be lost. |
| 4.0.6–4.0.7, 4.1.0–4.1.7, 4.2.0–4.2.1 | Native adapters are independent. Effect prefers filter messages and carries overrides through child paths. |

All tested versions expose the same representation IDs and payloads for
the supported checks. The hooks consistently prefer explicit filter messages
over inner invalid-value messages. Unknown leaf tags and missing check
metadata use the selected locale's invalid-value fallback. The empty-union
limitation below applies throughout the matrix.

### Reproduce the version checks

After `npm ci`, use Node 24 and npm to run the following from the root.

- `npm test` runs the development version only.
- `npm run matrix` checks 4.0.0, 4.0.6, 4.1.7, 4.2.1 and the latest stable 4.x,
  deduplicated.
- `npm run matrix:all` discovers every stable 4.x on public npm, excluding
  prereleases. It builds once and installs the tarball in isolated temporary
  consumers with strict peer checks. Each consumer verifies its resolved
  Effect version and shared module path, compiles the TypeScript contract
  and runs the same English, Spanish and French fixture tests.
- For new releases outside the peer range, `npm run matrix -- --all --probe`
  skips npm peer enforcement for exploration. Review upstream behavior and
  update the range and lockfile only for passing versions. Rerun the strict
  full matrix before claiming support.

## Synchronous boundaries

Effect's formatter traverses composites, pointers and nested filters. The hooks
use Effect Match on structured tags and representation IDs, Schema guards for
payloads, and Option for lazy fallback. The leaf hook reads explicit annotations
directly because Effect's default leaf renderer can include rejected input.
The check hook returns `undefined` for structured child failures so Effect can
visit each child. The hooks need no runtime. The example uses Result for
direct decoding and awaits the Standard Schema API, which permits async validation.

## Customize messages

```ts
const hooks = makeHooks("es", {
  catalog: { required: () => "Completa este campo." },
  translate: (message, locale) => {
    if (locale === "es" && message.key === "maxLength") {
      return `Máximo de ${message.limit} caracteres.`
    }
    return undefined
  }
})
```

Explicit Effect messages take precedence, including `messageMissingKey` on a field and `message` on a check. The synchronous translator can return `undefined` to defer to the partial catalog, then the built-in locale. The exported `Message` union narrows by `key`. Catalog functions receive the corresponding variant. Use `Partial<Catalog>` for a separate override object.

| Keys | Interpolation |
| --- | --- |
| required, type, string, number, boolean, invalid, integer, format, uuid | None |
| minLength, maxLength, minimum, maximum, greaterThan, lessThan | Numeric `limit` |
| range | Numeric `minimum` and `maximum`, boolean `exclusiveMinimum` and `exclusiveMaximum` |

## Add a language

Use [the French test fixture](test/fixtures/fr.ts) as a copyable template for
an application locale. Only English and Spanish ship with the library.

1. Import `LocaleDefinition` from `effect-schema-i18n`. Pick a literal code and
   provide a complete catalog using `satisfies LocaleDefinition<"fr">` with
   your code in place of `fr`. Translate every entry. The [message contract](src/messages.ts)
   supplies the keys and parameter types to all languages.
2. Pass the definition directly to `makeHooks(fr)`. The translator receives
   the definition's code. A partial `options.catalog` overrides individual
   entries for this call. Missing overrides fall back to the selected complete
   catalog. No registration or formatter changes are needed.
3. For a bundled language, copy [the English module](src/locales/en.ts)
   into `src/locales/`, translate it, and add its import and computed code
   entry to [the bundled registry](src/locales/index.ts). Reuse the shared
   interval helper where appropriate.
4. Add independent expected strings to [the conformance suite](test/validation.test.ts).
   It runs for every code in the required-field expectations. Run typecheck and tests.
   TypeScript checks keys and parameter shapes. Real failures verify wording,
   interpolation and paths.

## Coverage and privacy

The hooks use issue tags and `issue.filter.annotations?.representation` on failed checks. For example, `effect/schema/isMinLength` carries `{ minLength: 1 }` in its payload for a limit of one. Supported formats include patterns, UUID, GUID, ULID, Base64 and Base64URL. Unknown checks and unusable numeric limits fall back to a localized invalid-value message. Decoders such as `URLFromString` can emit a plain InvalidValue without a format ID and receive that same fallback.

Built-in messages and translator arguments omit submitted values. Explicit application messages are preserved verbatim, so keep sensitive data out of them. Leave Effect's `reportInput` disabled (the default). On all tested versions an empty AnyOf failure, such as a union with no matching candidate, bypasses both hooks. Effect can emit its own English message there and include input if reporting is enabled. Provide a safe explicit union message when needed.

See [the upstream snapshot guide](VENDOR.md) for the pinned, read-only Effect source and verification steps.
