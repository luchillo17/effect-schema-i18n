import assert from "node:assert/strict"
import { test } from "node:test"
import * as Effect from "effect/Effect"
import { keys } from "effect/Record"
import * as Getter from "effect/SchemaGetter"
import * as Schema from "effect/Schema"
import * as Issue from "effect/SchemaIssue"
import { makeHooks, toStandardSchemaV1, type Key, type Locale, type Options } from "../src/index.ts"
import { fr } from "./fixtures/fr.ts"

const secret = "private-input-987"
const options = { errors: "all", reportInput: true } as const

function failure(schema: Schema.ConstraintDecoder<unknown>, input: unknown) {
  const result = Schema.decodeUnknownResult(schema, options)(input)
  assert.equal(result._tag, "Failure")
  return result.failure.issue
}

const form = Schema.Struct({
  name: Schema.String,
  bio: Schema.String.check(Schema.isMaxLength(8)),
  contacts: Schema.Array(Schema.Struct({ age: Schema.Number }))
})
const input = { bio: secret, contacts: [{ age: secret }] }

test("Effect exposes the check representation on real failures", () => {
  const issue = failure(Schema.String.check(Schema.isMinLength(1)), "")
  assert.equal(issue._tag, "Composite")
  const check = issue.issues[0]
  assert.equal(check._tag, "Filter")
  assert.deepEqual(check.filter.annotations?.representation, {
    id: "effect/schema/isMinLength", payload: { minLength: 1 }
  })
})

type Case = readonly [Schema.ConstraintDecoder<unknown>, unknown, Record<Locale | "fr", string>]

// Independent expected strings keep the assertions separate from the catalogs.
const cases = {
  required: [Schema.Struct({ x: Schema.String }), {}, { en: "Required field.", es: "Campo obligatorio.", fr: "Champ obligatoire." }],
  type: [Schema.Array(Schema.String), secret, { en: "Incorrect type.", es: "Tipo incorrecto.", fr: "Type incorrect." }],
  string: [Schema.String, 42, { en: "Expected text.", es: "Se esperaba texto.", fr: "Texte attendu." }],
  boolean: [Schema.Boolean, secret, { en: "Expected a boolean.", es: "Se esperaba un valor booleano.", fr: "Booléen attendu." }],
  number: [Schema.Number, secret, { en: "Expected a number.", es: "Se esperaba un número.", fr: "Nombre attendu." }],
  range: [Schema.Number.check(Schema.isBetween({ minimum: -1, maximum: 3, exclusiveMaximum: true })), 3,
    { en: "Must be in the interval [-1, 3).", es: "Debe estar en el intervalo [-1, 3).", fr: "De -1 inclus à 3 exclu." }],
  integer: [Schema.Number.check(Schema.isInt()), 0.5,
    { en: "Expected an integer.", es: "Se esperaba un número entero.", fr: "Entier attendu." }],
  minLength: [Schema.String.check(Schema.isMinLength(3)), "",
    { en: "Minimum length is 3.", es: "La longitud mínima es 3.", fr: "Longueur minimale de 3." }],
  maxLength: [Schema.String.check(Schema.isMaxLength(8)), secret,
    { en: "Maximum length is 8.", es: "La longitud máxima es 8.", fr: "Longueur maximale de 8." }],
  greaterThan: [Schema.Number.check(Schema.isGreaterThan(0)), 0,
    { en: "Must be greater than 0.", es: "Debe ser mayor que 0.", fr: "Doit dépasser 0." }],
  lessThan: [Schema.Number.check(Schema.isLessThan(2)), 2,
    { en: "Must be less than 2.", es: "Debe ser menor que 2.", fr: "Doit être inférieur à 2." }],
  minimum: [Schema.Number.check(Schema.isGreaterThanOrEqualTo(5)), 4,
    { en: "Minimum is 5.", es: "El mínimo es 5.", fr: "Minimum de 5." }],
  maximum: [Schema.Number.check(Schema.isLessThanOrEqualTo(9)), 10,
    { en: "Maximum is 9.", es: "El máximo es 9.", fr: "Maximum de 9." }],
  uuid: [Schema.String.check(Schema.isUUID()), secret, { en: "Invalid UUID.", es: "UUID no válido.", fr: "UUID incorrect." }],
  format: [Schema.String.check(Schema.isPattern(/^a$/)), secret, { en: "Invalid format.", es: "Formato no válido.", fr: "Format incorrect." }],
  invalid: [Schema.String.check(Schema.makeFilter(() => false)), secret,
    { en: "Invalid value.", es: "Valor no válido.", fr: "Valeur incorrecte." }]
} satisfies Record<Key, Case>

for (const locale of keys(cases.required[2])) {
  const hooksFor = (options: Options<Locale | "fr"> = {}) =>
    locale === "fr" ? makeHooks(fr, options) : makeHooks(locale, options)

  test(locale + " preserves all paths in direct and form validation", async () => {
    const hooks = hooksFor()
    const messages = [cases.required, cases.maxLength, cases.number].map(entry => entry[2][locale])
    const expected = { issues: [
      { path: ["name"], message: messages[0] },
      { path: ["bio"], message: messages[1] },
      { path: ["contacts", 0, "age"], message: messages[2] }
    ] }
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)), expected)
    const adapter = toStandardSchemaV1(form, { ...hooks, parseOptions: options })
    assert.deepEqual(await adapter["~standard"].validate(input), expected)
    const valid = { name: "A", bio: "", contacts: [] }
    assert.deepEqual(await adapter["~standard"].validate(valid), { value: valid })
  })

  test(locale + " / explicit messages take precedence over translations", () => {
    const schema = Schema.Struct({
      name: Schema.String.annotateKey({ messageMissingKey: "Name needed" }),
      age: Schema.Number.annotate({ message: "Age needed" }),
      code: Schema.String.check(Schema.isMinLength(5, { message: "Longer code" })),
      token: Schema.String.check(Schema.makeFilter(() => "Expired"))
    })
    const format = Issue.makeFormatterStandardSchemaV1(hooksFor({ translate: () => "override" }))
    const issues = format(failure(schema, { age: secret, code: "", token: secret })).issues
    assert.deepEqual(issues.map(i => i.message), ["Name needed", "Age needed", "Longer code", "Expired"])
  })

  test(locale + " / translator, partial catalog and built-ins compose", async () => {
    const hooks = hooksFor({
      catalog: { maxLength: ({ limit }) => "≤ " + limit },
      translate: (message, locale) => {
        if (message.key === "maxLength") assert.equal(message.limit.toFixed(), "8")
        assert.ok(!JSON.stringify(message).includes(secret))
        return message.key === "required" ? locale + "!" : undefined
      }
    })
    const expected = [locale + "!", "≤ 8", cases.number[2][locale]]
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)).issues.map(i => i.message), expected)
    const result = await toStandardSchemaV1(form, hooks)["~standard"].validate(input)
    assert.deepEqual(result.issues?.map(i => i.message), expected)
  })

  for (const [key, [schema, value, messages]] of Object.entries(cases)) {
    test(locale + " / " + key, async () => {
      const hooks = hooksFor({
        translate: (message, code) => {
          assert.equal(code, locale)
          assert.equal(message.key, key)
          assert.ok(!JSON.stringify(message).includes(secret))
          return undefined
        }
      })
      const expected = { issues: [{ path: key === "required" ? ["x"] : [], message: messages[locale] }] }
      assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(schema, value)), expected)
      const adapter = toStandardSchemaV1(schema, { ...hooks, parseOptions: options })
      assert.deepEqual(await adapter["~standard"].validate(value), expected)
    })
  }

  test(locale + " / check annotations take precedence over inner messages", async () => {
    const schema = Schema.String.check(Schema.makeFilter(() => "inner", { message: "outer" }))
    const expected = { issues: [{ path: [], message: "outer" }] }
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooksFor())(failure(schema, secret)), expected)
    assert.deepEqual(await toStandardSchemaV1(schema, hooksFor())["~standard"].validate(secret), expected)
  })

  test(locale + " / additional formats, unknown conversions and unusable payloads", () => {
    const format = Issue.makeFormatterStandardSchemaV1(hooksFor())
    for (const check of [Schema.isULID(), Schema.isGUID(), Schema.isBase64(), Schema.isBase64Url()]) {
      const issue = failure(Schema.String.check(check), secret + "!")
      assert.equal(format(issue).issues[0]?.message, cases.format[2][locale])
    }
    for (const schema of [
      Schema.URLFromString,
      Schema.Literal("yes"),
      Schema.String.check(Schema.makeFilter(() => false, {
        representation: { id: "effect/schema/isMaxLength", payload: { maxLength: secret } }
      }))
    ]) {
      assert.equal(format(failure(schema, secret)).issues[0]?.message, cases.invalid[2][locale])
    }
  })

  test(locale + " / unknown leaves and missing fields fail closed", () => {
    const hooks = hooksFor()
    // Future or incomplete shapes cannot be constructed by the installed Effect.
    for (const issue of [{ _tag: "FutureIssue", input: secret }, { _tag: "InvalidType" }, {}]) {
      assert.equal(hooks.leafHook(issue as Issue.Leaf), cases.invalid[2][locale])
    }
    assert.equal(hooks.checkHook({ _tag: "Filter" } as Issue.Filter), cases.invalid[2][locale])
  })

  test(locale + " / empty AnyOf bypasses hooks and honors an explicit union message", async () => {
    const union = Schema.Union([Schema.String, Schema.Number])
    const hooks = hooksFor({ translate: () => assert.fail("Unexpected translation") })
    const validate = toStandardSchemaV1(union, hooks)["~standard"].validate
    assert.deepEqual(await validate(false), { issues: [{ path: [], message: "Expected string | number" }] })
    const safe = union.annotate({ message: "Choose one" })
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(safe, false)),
      { issues: [{ path: [], message: "Choose one" }] })
  })
}

test("concurrent adapters for one schema stay independent", async () => {
  const adapter = (locale: Locale) => toStandardSchemaV1(form, makeHooks(locale))["~standard"]
  const en = adapter("en")
  const es = adapter("es")
  const results = await Promise.all([en, es, es, en].map(async a => (await a.validate(input)).issues?.[0]?.message))
  assert.equal("~standard" in form, false)
  assert.deepEqual(results, ["Required field.", "Campo obligatorio.", "Campo obligatorio.", "Required field."])
})

test("native hooks remain usable on a fresh schema", async () => {
  const schema = Schema.Struct({ title: Schema.String })
  const adapter = Schema.toStandardSchemaV1(schema, makeHooks("es"))
  assert.deepEqual(await adapter["~standard"].validate({}), {
    issues: [{ path: ["title"], message: "Campo obligatorio." }]
  })
})

test("malformed range flags and impossible length metadata fall back safely", () => {
  const format = Issue.makeFormatterStandardSchemaV1(makeHooks("es"))
  const malformed: Schema.Annotations.Filter[] = [
    { representation: { id: "effect/schema/isBetween", payload: { minimum: 0, maximum: 4, exclusiveMinimum: secret } } },
    { representation: { id: "effect/schema/isMinLength", payload: { minLength: -1 } } }
  ]
  for (const { representation } of malformed) {
    const schema = Schema.String.check(Schema.makeFilter(() => false, { representation }))
    assert.deepEqual(format(failure(schema, secret)).issues, [{ path: [], message: "Valor no válido." }])
  }
})

test("a complete external locale works with both adapters and local overrides", async () => {
  const hooks = makeHooks(fr, {
    translate: (message, code) => message.key === "required" ? code + "!" : undefined
  })
  const expected = { issues: [
    { path: ["name"], message: "fr!" },
    { path: ["bio"], message: "Longueur maximale de 8." },
    { path: ["contacts", 0, "age"], message: "Nombre attendu." }
  ] }
  assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)), expected)
  assert.deepEqual(await toStandardSchemaV1(form, hooks)["~standard"].validate(input), expected)
})

test("overlapping async validations isolate all three locales", async () => {
  const schema = Schema.String.pipe(Schema.decode({
    decode: Getter.transformEffect((value: string) => Effect.as(Effect.sleep("5 millis"), value)),
    encode: Getter.passthrough()
  })).check(Schema.isMaxLength(8))

  const pending = [makeHooks("es"), makeHooks(fr), makeHooks("en")].map(hooks =>
    toStandardSchemaV1(schema, hooks)["~standard"].validate(secret))
  assert.ok(pending.every(result => result instanceof Promise))
  const results = await Promise.all(pending)
  assert.deepEqual(results.map(result => result.issues?.[0]?.message), [
    "La longitud máxima es 8.", "Longueur maximale de 8.", "Maximum length is 8."
  ])
})
