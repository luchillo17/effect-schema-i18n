import { interval } from "../messages.ts"
import type { LocaleDefinition } from "../messages.js"

export const en: LocaleDefinition<"en"> = {
  code: "en",
  catalog: {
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
  }
}
