// Compile-only checks for the public contract.
import * as Schema from "effect/Schema"
import type { StandardSchemaV1 } from "effect/StandardSchema"
import { makeHooks, toStandardSchemaV1, type Catalog, type LocaleDefinition, type Message } from "../src/index.ts"
import { fr } from "./fixtures/fr.ts"

const overrides: Partial<Catalog> = { required: () => "Required" }
makeHooks("es", { catalog: overrides })
makeHooks(fr, { translate: (_, code) => {
  const french: "fr" = code
  return french
} })

// @ts-expect-error A partial override cannot be registered as a complete locale.
const incomplete: LocaleDefinition = { code: "xx", catalog: overrides }
// @ts-expect-error Limits are numeric.
const wrongLimit: Message = { key: "maxLength", limit: "8" }
// @ts-expect-error Range messages need both endpoint flags.
const incompleteRange: Message = { key: "range", minimum: 2, maximum: 9 }
// @ts-expect-error Required fields have no limit.
const wrongParameters: Catalog["required"] = ({ limit }) => String(limit)
// @ts-expect-error New locale codes require a full definition.
makeHooks("fr")

const decodedNumber: StandardSchemaV1<string, number> =
  toStandardSchemaV1(Schema.NumberFromString, makeHooks("en"))
// @ts-expect-error The decoded type is a number.
const wrongOutput: StandardSchemaV1<string, string> = decodedNumber
