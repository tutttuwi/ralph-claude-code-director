# Architecture Knowledge

Project-specific architecture decisions for Ralph loops. Replace `<TODO>` markers for your stack.

Canonical spec (if any): `<TODO: e.g. docs/architecture.md at repo root>`.
This file captures **why we chose X / where we got stuck** — not full specs.

---

## Basic rules

- Layering: `<TODO: e.g. presentation / domain / data per feature>`
- Shared code: `<TODO: e.g. core/ or shared/>`
- State: `<TODO: e.g. immutable models, sealed classes, freezed>`
- Navigation / DI: `<TODO: e.g. go_router + Riverpod providers>`

---

## Patterns we use

### Interface + NoOp + real implementation

For external SDKs (auth, analytics, payments):

1. Domain interface
2. `NoOp*` for dev/test defaults
3. Real adapter swapped via DI / flavor

Reason: dev boots without secrets; tests stay side-effect free.

### Environment switching via DI overrides

- `<TODO: bootstrap / flavor / env>` selects NoOp vs production implementations
- Avoid scattering `if (kDebugMode)` across features

---

## Do not

- Leak UI/framework types into domain layer
- Call build tools directly if the project standardizes on `make` / wrapper scripts
- Read `.env*` or secret files (see `env-and-secrets.md`)

---

## Changelog

<!-- Append ## YYYY-MM-DD: summary when Ralph learns something new -->
