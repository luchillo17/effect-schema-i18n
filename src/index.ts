import * as Issue from "effect/SchemaIssue"

export type Locale = "en" | "es"

type LimitKey = "minLength" | "maxLength" | "minimum" | "maximum" | "greaterThan" | "lessThan"
type Key = LimitKey | "range" | "required" | "type" | "string" | "number" | "boolean"
  | "invalid" | "format" | "uuid" | "integer"

type Range = {
  readonly minimum: number
  readonly maximum: number
  readonly exclusiveMinimum: boolean
  readonly exclusiveMaximum: boolean
}

/** Only schema constraints are passed to translators. */
export type Message<K extends Key = Key> = {
  [P in K]: { readonly key: P } & (
    P extends LimitKey ? { readonly limit: number } : P extends "range" ? Range : unknown
  )
}[K]

export type Catalog = { readonly [K in Key]: (message: Message<K>) => string }

export interface Options {
  readonly catalog?: Partial<Catalog>
  readonly translate?: (message: Message, locale: Locale) => string | undefined
}

function interval({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  return `${exclusiveMinimum ? "(" : "["}${minimum}, ${maximum}${exclusiveMaximum ? ")" : "]"}`
}

const catalogs: Record<Locale, Catalog> = {
  en: {
    required: () => "Required field.",
    type: () => "Incorrect type.",
    string: () => "Expected text.",
    number: () => "Expected a number.",
    boolean: () => "Expected a boolean.",
    invalid: () => "Invalid value.",
    format: () => "Invalid format.",
    uuid: () => "Invalid UUID.",
    integer: () => "Expected an integer.",
    minLength: ({ limit }) => `Minimum length is ${limit}.`,
    maxLength: ({ limit }) => `Maximum length is ${limit}.`,
    minimum: ({ limit }) => `Minimum is ${limit}.`,
    maximum: ({ limit }) => `Maximum is ${limit}.`,
    greaterThan: ({ limit }) => `Must be greater than ${limit}.`,
    lessThan: ({ limit }) => `Must be less than ${limit}.`,
    range: bounds => `Must be in the interval ${interval(bounds)}.`
  },
  es: {
    required: () => "Campo obligatorio.",
    type: () => "Tipo incorrecto.",
    string: () => "Se esperaba texto.",
    number: () => "Se esperaba un número.",
    boolean: () => "Se esperaba un valor booleano.",
    invalid: () => "Valor no válido.",
    format: () => "Formato no válido.",
    uuid: () => "UUID no válido.",
    integer: () => "Se esperaba un número entero.",
    minLength: ({ limit }) => `La longitud mínima es ${limit}.`,
    maxLength: ({ limit }) => `La longitud máxima es ${limit}.`,
    minimum: ({ limit }) => `El mínimo es ${limit}.`,
    maximum: ({ limit }) => `El máximo es ${limit}.`,
    greaterThan: ({ limit }) => `Debe ser mayor que ${limit}.`,
    lessThan: ({ limit }) => `Debe ser menor que ${limit}.`,
    range: bounds => `Debe estar en el intervalo ${interval(bounds)}.`
  }
}

function leafMessage(issue: Issue.Leaf): Message {
  if (issue._tag === "MissingKey") return { key: "required" }
  if (issue._tag !== "InvalidType") return { key: "invalid" }
  switch (issue.ast._tag) {
    case "String": return { key: "string" }
    case "Number": return { key: "number" }
    case "Boolean": return { key: "boolean" }
    case "Literal": return { key: "invalid" }
    case "TemplateLiteral": return { key: "format" }
    default: return { key: "type" }
  }
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function bound(key: LimitKey, limit: unknown): Message {
  return finite(limit) ? { key, limit } : { key: "invalid" }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function checkMessage(issue: Issue.Filter): Message {
  const representation = issue.filter.annotations?.representation
  const payload: Record<string, unknown> = isRecord(representation?.payload) ? representation.payload : {}
  switch (representation?.id) {
    case "effect/schema/isUUID": return { key: "uuid" }
    case "effect/schema/isPattern":
    case "effect/schema/isGUID":
    case "effect/schema/isULID":
    case "effect/schema/isBase64":
    case "effect/schema/isBase64Url": return { key: "format" }
    case "effect/schema/isInt": return { key: "integer" }
    case "effect/schema/isMinLength": return bound("minLength", payload.minLength)
    case "effect/schema/isMaxLength": return bound("maxLength", payload.maxLength)
    case "effect/schema/isGreaterThan": return bound("greaterThan", payload.exclusiveMinimum)
    case "effect/schema/isLessThan": return bound("lessThan", payload.exclusiveMaximum)
    case "effect/schema/isGreaterThanOrEqualTo": return bound("minimum", payload.minimum)
    case "effect/schema/isLessThanOrEqualTo": return bound("maximum", payload.maximum)
    case "effect/schema/isBetween": {
      if (!finite(payload.minimum) || !finite(payload.maximum)) break
      return {
        key: "range", minimum: payload.minimum, maximum: payload.maximum,
        exclusiveMinimum: payload.exclusiveMinimum === true,
        exclusiveMaximum: payload.exclusiveMaximum === true
      }
    }
  }
  return { key: "invalid" }
}

/** Pass the same options to either Effect Standard Schema formatter. */
export function makeHooks(locale: Locale, options: Options = {}) {
  function lookup<K extends Key>(message: Message<K>): string {
    return options.catalog?.[message.key]?.(message)
      ?? catalogs[locale][message.key](message)
  }

  function render(message: Message) {
    return options.translate?.(message, locale) ?? lookup(message)
  }

  const leafHook: Issue.LeafHook = issue => {
    const annotations = "annotations" in issue ? issue.annotations : issue.ast.annotations
    const explicit = annotations?.[issue._tag === "MissingKey" ? "messageMissingKey"
      : issue._tag === "UnexpectedKey" ? "messageUnexpectedKey" : "message"]
    return typeof explicit === "string" ? explicit : render(leafMessage(issue))
  }

  const checkHook: Issue.CheckHook = issue => {
    const explicit = Issue.defaultCheckHook(issue)
    if (explicit !== undefined) return explicit
    // Let Effect descend into structured custom errors, preserving child messages.
    // For InvalidValue, returning undefined would enable Effect's input-bearing default.
    return issue.issue._tag === "InvalidValue" ? render(checkMessage(issue)) : undefined
  }

  return { leafHook, checkHook }
}
