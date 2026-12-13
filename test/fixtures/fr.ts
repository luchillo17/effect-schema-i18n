import type { LocaleDefinition } from "../../src/index.ts"

// A complete application locale. No global registration or bundled defaults.
export const fr = {
  code: "fr",
  catalog: {
    required: () => "Champ obligatoire.",
    type: () => "Type incorrect.",
    string: () => "Texte attendu.",
    number: () => "Nombre attendu.",
    boolean: () => "Booléen attendu.",
    invalid: () => "Valeur incorrecte.",
    format: () => "Format incorrect.",
    uuid: () => "UUID incorrect.",
    integer: () => "Entier attendu.",
    minLength: ({ limit }) => `Longueur minimale de ${limit}.`,
    maxLength: ({ limit }) => `Longueur maximale de ${limit}.`,
    minimum: ({ limit }) => `Minimum de ${limit}.`,
    maximum: ({ limit }) => `Maximum de ${limit}.`,
    greaterThan: ({ limit }) => `Doit dépasser ${limit}.`,
    lessThan: ({ limit }) => `Doit être inférieur à ${limit}.`,
    range: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) =>
      `De ${minimum} ${exclusiveMinimum ? "exclu" : "inclus"} à ${maximum} ${exclusiveMaximum ? "exclu" : "inclus"}.`
  }
} satisfies LocaleDefinition<"fr">
