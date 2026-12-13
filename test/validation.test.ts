import assert from "node:assert/strict"
import { test } from "node:test"
import * as Schema from "effect/Schema"
import * as Issue from "effect/SchemaIssue"
import { makeHooks, type Locale } from "../src/index.ts"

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

for (const locale of ["en", "es"] as const) {
  test(locale + " preserves all paths in direct and form validation", async () => {
    const hooks = makeHooks(locale)
    const messages = locale === "en"
      ? ["Required field.", "Maximum length is 8.", "Expected a number."]
      : ["Campo obligatorio.", "La longitud máxima es 8.", "Se esperaba un número."]
    const expected = { issues: [
      { path: ["name"], message: messages[0] },
      { path: ["bio"], message: messages[1] },
      { path: ["contacts", 0, "age"], message: messages[2] }
    ] }
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)), expected)
    const adapter = Schema.toStandardSchemaV1(form, { ...hooks, parseOptions: options })
    assert.deepEqual(await adapter["~standard"].validate(input), expected)
    const valid = { name: "A", bio: "", contacts: [] }
    assert.deepEqual(await adapter["~standard"].validate(valid), { value: valid })
  })
}

test("Effect 4.2.1 exposes the check representation on real failures", () => {
  const issue = failure(Schema.String.check(Schema.isMinLength(1)), "")
  assert.equal(issue._tag, "Composite")
  const check = issue.issues[0]
  assert.equal(check._tag, "Filter")
  assert.deepEqual(check.filter.annotations?.representation, {
    id: "effect/schema/isMinLength", payload: { minLength: 1 }
  })
})

const cases = [
  [Schema.Number.check(Schema.isBetween({ minimum: -1, maximum: 3, exclusiveMaximum: true })), 3,
    "Must be in the interval [-1, 3).", "Debe estar en el intervalo [-1, 3)."],
  [Schema.String.check(Schema.isULID()), secret, "Invalid format.", "Formato no válido."],
  [Schema.Number.check(Schema.isInt()), 0.5, "Expected an integer.", "Se esperaba un número entero."],
  [Schema.Literal("yes"), secret, "Invalid value.", "Valor no válido."],
  [Schema.String.check(Schema.makeFilter(() => false, {
    representation: { id: "effect/schema/isMaxLength", payload: { maxLength: secret } }
  })), secret, "Invalid value.", "Valor no válido."],
  [Schema.String.check(Schema.isMinLength(3)), "", "Minimum length is 3.", "La longitud mínima es 3."],
  [Schema.Number.check(Schema.isGreaterThan(0)), 0, "Must be greater than 0.", "Debe ser mayor que 0."],
  [Schema.Number.check(Schema.isLessThan(2)), 2, "Must be less than 2.", "Debe ser menor que 2."],
  [Schema.Number.check(Schema.isGreaterThanOrEqualTo(5)), 4, "Minimum is 5.", "El mínimo es 5."],
  [Schema.Number.check(Schema.isLessThanOrEqualTo(9)), 10, "Maximum is 9.", "El máximo es 9."],
  [Schema.String.check(Schema.isUUID()), secret, "Invalid UUID.", "UUID no válido."],
  [Schema.String.check(Schema.isPattern(/^a$/)), secret, "Invalid format.", "Formato no válido."],
  [Schema.URLFromString, secret, "Invalid value.", "Valor no válido."],
  [Schema.String.check(Schema.makeFilter(() => false)), secret, "Invalid value.", "Valor no válido."]
] as const

for (const [schema, value, en, es] of cases) {
  test(en + " / " + es, () => {
    const issue = failure(schema, value)
    for (const locale of ["en", "es"] as const) {
      const format = Issue.makeFormatterStandardSchemaV1(makeHooks(locale))
      assert.deepEqual(format(issue).issues, [{ path: [], message: locale === "en" ? en : es }])
    }
  })
}

test("explicit messages take precedence over translations", () => {
  const schema = Schema.Struct({
    name: Schema.String.annotateKey({ messageMissingKey: "Name needed" }),
    age: Schema.Number.annotate({ message: "Age needed" }),
    code: Schema.String.check(Schema.isMinLength(5, { message: "Longer code" })),
    token: Schema.String.check(Schema.makeFilter(() => "Expired"))
  })
  const format = Issue.makeFormatterStandardSchemaV1(makeHooks("es", { translate: () => "override" }))
  const issues = format(failure(schema, { age: secret, code: "", token: secret })).issues
  assert.deepEqual(issues.map(i => i.message), ["Name needed", "Age needed", "Longer code", "Expired"])
})

test("translator, partial catalog and built-ins compose", () => {
  const hooks = makeHooks("es", {
    catalog: { maxLength: ({ limit }) => "≤ " + limit },
    translate: (message, locale) => {
      if (message.key === "maxLength") assert.equal(message.limit.toFixed(), "8")
      assert.ok(!JSON.stringify(message).includes(secret))
      return message.key === "required" ? locale + "!" : undefined
    }
  })
  assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)).issues.map(i => i.message),
    ["es!", "≤ 8", "Se esperaba un número."])
})

test("concurrent adapters for one schema stay independent", async () => {
  const adapter = (locale: Locale) => Schema.toStandardSchemaV1(form, makeHooks(locale))["~standard"]
  const en = adapter("en")
  const es = adapter("es")
  const results = await Promise.all([en, es, es, en].map(async a => (await a.validate(input)).issues?.[0]?.message))
  assert.deepEqual(results, ["Required field.", "Campo obligatorio.", "Campo obligatorio.", "Required field."])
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
