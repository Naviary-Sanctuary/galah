# Changelog

**English** · [한국어](CHANGELOG.ko.md)

## Unreleased

### Added

- `Galah.initialize()` and `orm.close()` for MySQL and PostgreSQL on Bun and Node.js.
- Entity registration by class or glob, database-specific column inference, and explicit composite key ordering.
- [`orm.getMetadata()`](README.md#connect-and-inspect-mappings) for read-only access to table names, column mappings, and primary key order.
- A TypeScript build that emits CommonJS and ESM entry points with matching type declarations.
- Local lint, formatting, type checking, and build checks through `bun run check`, plus pre-commit checks with Lefthook.
- The [API preview](README.md#api-preview), [design](docs/design.md), and [contribution guide](CONTRIBUTING.md) in English and Korean.
