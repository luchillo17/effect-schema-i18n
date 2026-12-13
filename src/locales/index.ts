import { en } from "./en.ts"
import { es } from "./es.ts"

export const bundled = { [en.code]: en, [es.code]: es }
export type Locale = keyof typeof bundled
