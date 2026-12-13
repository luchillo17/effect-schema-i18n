import { interval } from "../messages.ts"
import type { LocaleDefinition } from "../messages.js"

export const es: LocaleDefinition<"es"> = {
  code: "es",
  catalog: {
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
