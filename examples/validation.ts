import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as SchemaIssue from "effect/SchemaIssue"
import { makeHooks, toStandardSchemaV1 } from "../src/index.ts"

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

const hooks = makeHooks("es", {
  catalog: { maxLength: ({ limit }) => `Máximo de ${limit} caracteres.` },
  translate: (message, locale) =>
    locale === "es" && message.key === "required" ? "Falta este campo." : undefined
})
const form = toStandardSchemaV1(profile, hooks)
console.log((await form["~standard"].validate(input)).issues)
