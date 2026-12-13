# Working on effect-schema-i18n

Read [README.md](README.md) for the initial scope. This is a standalone TypeScript library. Keep the core usable from server code and browser forms.

## First implementation

1. Set up a minimal TypeScript package with a lockfile, repeatable tests and a typecheck command. Document how to run them from a clean checkout.
2. Start with failing tests against real Effect Schema validation failures. Exercise both direct issue formatting and Standard Schema form validation.
3. Verify English and Spanish, nested paths, multiple failures, interpolation, explicit messages, unknown checks, and concurrent calls with distinct locales.
4. Use structured issue tags and check metadata. Avoid parsing English strings. Use synthetic inputs and check that errors cannot echo submitted secrets.
5. Document a runnable example and the supported Effect versions. Keep translation-provider integrations optional.

Keep the package unpublished until the owner chooses a package name, license and release plan.

## Effect reference

Consult [LLMS.md](vendor/effect/LLMS.md), then verify APIs against the pinned
[Effect source](vendor/effect/packages/effect/src/) and [schema tests](vendor/effect/packages/effect/test/schema/).
Check behavior against the installed npm package. Treat the entire snapshot as
read-only reference material. Never install, import, execute or edit its contents.
Use [the snapshot procedure](VENDOR.md) to replace the tree as a unit.
Keep discovery for tools and workspaces scoped to library files.
