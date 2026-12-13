type LimitKey = "minLength" | "maxLength" | "minimum" | "maximum" | "greaterThan" | "lessThan"
export type Key = LimitKey | "range" | "required" | "type" | "string" | "number" | "boolean"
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

export interface LocaleDefinition<Code extends string = string> {
  readonly code: Code
  readonly catalog: Catalog
}

export function interval({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  return `${exclusiveMinimum ? "(" : "["}${minimum}, ${maximum}${exclusiveMaximum ? ")" : "]"}`
}
