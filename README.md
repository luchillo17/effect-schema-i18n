# effect-schema-i18n

Localized validation messages for Effect Schema v4.

This repository is a project brief. There is no published package or working API yet.

## First milestone

Make the same schema report useful errors in English and Spanish without changing the schema when the locale changes. Start with a required name, a maximum length and a nested field with the wrong type. A form should be able to show all three errors at once, each beside the correct field.

- Provide English and Spanish messages for common built-in checks, including interpolation of limits.
- Keep the formatter independent of UI frameworks. Allow applications to supply translations from their own catalogs.
- Preserve field paths, explicit business messages and a sensible fallback for unknown checks. Never include submitted values in default messages.
- Allow two requests to use different languages concurrently without changing global state.

## Integration points

Effect exposes `leafHook` and `checkHook` through its [error formatters](https://effect.website/docs/v4/schema/error-formatters). The same hooks can be used with `Schema.toStandardSchemaV1` for form validation. See the [upstream translation example](https://github.com/Effect-TS/effect/blob/97bb35b0d030a3423dd7ddb3517adfe7a1e4592b/packages/effect/SCHEMA.md#L6657-L6772).

The first compatibility target is Effect 4.2.1. Verify the installed version before relying on example code. In 4.2.1, a failed `Schema.isMinLength(1)` check exposes `issue.filter.annotations?.representation` with ID `effect/schema/isMinLength` and payload `{ minLength: 1 }`. The example's older `meta` property was undefined in that version.
