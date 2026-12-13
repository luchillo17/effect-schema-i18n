import * as Match from "effect/Match"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import * as Issue from "effect/SchemaIssue"

import { bundled } from "./locales/index.ts"
import type { Locale } from "./locales/index.js"
import type { Catalog, Key, LocaleDefinition, Message } from "./messages.js"

export type { Catalog, Key, LocaleDefinition, Message } from "./messages.js"
export type { Locale } from "./locales/index.js"

export interface Options<Code extends string = Locale> {
  readonly catalog?: Partial<Catalog>
  readonly translate?: (message: Message, locale: Code) => string | undefined
}

const invalid = (): Message => ({ key: "invalid" })

const typeMessage = Match.type<Issue.InvalidType["ast"]>().pipe(
  Match.tag("String", (): Message => ({ key: "string" })),
  Match.tag("Number", (): Message => ({ key: "number" })),
  Match.tag("Boolean", (): Message => ({ key: "boolean" })),
  Match.tag("Literal", invalid),
  Match.tag("TemplateLiteral", (): Message => ({ key: "format" })),
  Match.orElse((): Message => ({ key: "type" }))
)

function leafMessage(issue: Issue.Leaf): Message {
  return Match.valueTags(issue, {
    MissingKey: (): Message => ({ key: "required" }),
    InvalidType: ({ ast }) => typeMessage(ast),
    InvalidValue: invalid,
    UnexpectedKey: invalid,
    Forbidden: invalid,
    OneOf: invalid
  })
}

// Check annotations are extensible JSON. Validate only the fields we interpolate.
const length = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))
const isRange = Schema.is(Schema.Struct({
  minimum: Schema.Finite,
  maximum: Schema.Finite,
  exclusiveMinimum: Schema.optionalKey(Schema.Boolean),
  exclusiveMaximum: Schema.optionalKey(Schema.Boolean)
}))

const checkMessage = Match.type<Schema.Annotations.Filter["representation"]>().pipe(
  Match.when({ id: "effect/schema/isMinLength", payload: Schema.is(Schema.Struct({ minLength: length })) },
    ({ payload }): Message => ({ key: "minLength", limit: payload.minLength })),
  Match.when({ id: "effect/schema/isMaxLength", payload: Schema.is(Schema.Struct({ maxLength: length })) },
    ({ payload }): Message => ({ key: "maxLength", limit: payload.maxLength })),
  Match.when({ id: "effect/schema/isGreaterThan", payload: Schema.is(Schema.Struct({ exclusiveMinimum: Schema.Finite })) },
    ({ payload }): Message => ({ key: "greaterThan", limit: payload.exclusiveMinimum })),
  Match.when({ id: "effect/schema/isLessThan", payload: Schema.is(Schema.Struct({ exclusiveMaximum: Schema.Finite })) },
    ({ payload }): Message => ({ key: "lessThan", limit: payload.exclusiveMaximum })),
  Match.when({ id: "effect/schema/isGreaterThanOrEqualTo", payload: Schema.is(Schema.Struct({ minimum: Schema.Finite })) },
    ({ payload }): Message => ({ key: "minimum", limit: payload.minimum })),
  Match.when({ id: "effect/schema/isLessThanOrEqualTo", payload: Schema.is(Schema.Struct({ maximum: Schema.Finite })) },
    ({ payload }): Message => ({ key: "maximum", limit: payload.maximum })),
  Match.when({ id: "effect/schema/isBetween", payload: isRange },
    ({ payload }): Message => ({
      key: "range", minimum: payload.minimum, maximum: payload.maximum,
      exclusiveMinimum: payload.exclusiveMinimum ?? false,
      exclusiveMaximum: payload.exclusiveMaximum ?? false
    })),
  Match.when({ id: "effect/schema/isUUID" }, (): Message => ({ key: "uuid" })),
  Match.when({ id: "effect/schema/isInt" }, (): Message => ({ key: "integer" })),
  Match.when({ id: Match.is(
    "effect/schema/isPattern", "effect/schema/isGUID", "effect/schema/isULID",
    "effect/schema/isBase64", "effect/schema/isBase64Url"
  ) }, (): Message => ({ key: "format" })),
  Match.orElse(invalid)
)

// Effect exposes defaultCheckHook, but its defaultLeafHook also formats rejected input.
// Read only explicit annotations, following SchemaIssue's message selection.
const readMessage = Schema.decodeUnknownOption(Schema.String)

function explicitLeaf(issue: Issue.Leaf) {
  const annotations = "annotations" in issue ? issue.annotations : issue.ast.annotations
  const key = Match.value(issue).pipe(
    Match.tag("MissingKey", () => "messageMissingKey" as const),
    Match.tag("UnexpectedKey", () => "messageUnexpectedKey" as const),
    Match.orElse(() => "message" as const)
  )
  return readMessage(annotations?.[key])
}

/** Pass the same options to either Effect Standard Schema formatter. */
export function makeHooks<Code extends string>(
  locale: (Code & Locale) | LocaleDefinition<Code>,
  options: Options<NoInfer<Code>> = {}
) {
  const code = typeof locale === "string" ? locale : locale.code
  const catalog: Catalog = typeof locale === "string" ? bundled[locale].catalog : locale.catalog

  function lookup<K extends Key>(message: Message<K>): string {
    return Option.fromNullishOr(options.catalog?.[message.key]?.(message)).pipe(
      Option.getOrElse(() => catalog[message.key](message))
    )
  }

  function render(message: Message) {
    return Option.fromNullishOr(options.translate?.(message, code)).pipe(
      Option.getOrElse(() => lookup(message))
    )
  }

  const leafHook: Issue.LeafHook = issue => explicitLeaf(issue).pipe(
    Option.getOrElse(() => render(leafMessage(issue)))
  )

  // A missing override lets Effect traverse nested custom failures. For InvalidValue
  // always supply a message to prevent the upstream input-bearing default.
  const checkHook: Issue.CheckHook = issue => Option.fromNullishOr(Issue.defaultCheckHook(issue)).pipe(
    Option.getOrElse(() => issue.issue._tag === "InvalidValue"
      ? render(checkMessage(issue.filter.annotations?.representation))
      : undefined)
  )

  return { leafHook, checkHook }
}
