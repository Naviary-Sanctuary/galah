# Contributing to Galah

**English** · [한국어](CONTRIBUTING.ko.md)

Galah is in early development. The [README](README.md) separates what you can build today from the planned API. The [implementation plan](docs/design.md#implementation-plan-and-verification) lists the behavior to verify at each stage.

## Where to start

- [Report a bug](https://github.com/Naviary-Sanctuary/galah/issues/new?template=bug_report.yml) with a minimal reproduction, the commit you tested, and the relevant runtime and TypeScript versions.
- [Propose a change](https://github.com/Naviary-Sanctuary/galah/issues/new?template=feature_request.yml) with a short TypeScript example. Show the expected result or inferred type and explain what would change for existing callers.
- For a documentation fix, link to the affected section in your pull request. Small fixes can go straight to a pull request.

Check [existing issues](https://github.com/Naviary-Sanctuary/galah/issues) before opening a new one. For vulnerabilities, follow the [security policy](SECURITY.md).

## Local development

Create a branch from `main` in your fork. Use Bun 1.5.0 as specified in [`mise.toml`](https://github.com/Naviary-Sanctuary/galah/blob/main/mise.toml).

```sh
bun install --frozen-lockfile
bun run check
```

`bun run check` and the unit tests run without a database.

| Command             | What it does                                                                     |
| ------------------- | -------------------------------------------------------------------------------- |
| `bun run lint`      | Check source files with Oxlint. Use `bun run lint:fix` to apply automatic fixes. |
| `bun run fmt:check` | Check formatting without writing files. Use `bun run fmt` to apply Oxfmt.        |
| `bun run typecheck` | Check TypeScript in `src/` and `tests/` without emitting files.                  |
| `bun run build`     | Compile `src/` to JavaScript and type declarations in `dist/`.                   |
| `bun run check`     | Run lint, formatting checks, type checking, and the build in order.              |
| `bun run test`      | Run unit tests and configured database integration tests on Bun.                 |
| `bun run test:node` | Compile the integration tests with `tsc` and run them on Node.js.                |

Mirror the `src/` directory structure under `tests/`. To check connectivity, set `GALAH_TEST_MYSQL_URL` or `GALAH_TEST_POSTGRES_URL` to a disposable test database URL, then run both test commands. A missing URL skips that database. Set both variables to cover both adapters. We recommend Node.js 22.17 or later for the Node.js tests.

With the recommended Oxc extension, VS Code formats files on save. Use kebab-case for file names, such as `column-declaration.ts`.

### Git hooks

Lefthook can install its pre-commit hook during dependency installation. To skip installation scripts, run `bun install --frozen-lockfile --ignore-scripts`. Run `bun run hooks:install` to install or restore the hook later.

The hook checks formatting and lint on staged paths. TypeScript or JSON changes also trigger a project-wide type check. The hook never rewrites or stages files.

## Testing a change

Choose checks that exercise the behavior you changed. Include the command and outcome in the pull request.

- **Public types** — Cover successful inference and a rejected call. For a field path, check both `bird.species` and a typo such as `bird.specise`.
- **Runtime behavior** — Cover invalid inputs that can reach the implementation from JavaScript. For decorator metadata, compare direct execution in Bun with the compiled output in Node.js.
- **Database behavior** — Use synthetic data in a disposable database. Check the SQL, bound parameters, and resulting rows. For a rejected write, verify that the rows stayed unchanged.

## Pull requests

Keep each change focused. Explain the reason for the change, its effect on callers, and any checks you could not run. Discuss changes to the public API or persistence semantics in an issue before a large implementation.

Update English and Korean documentation together. Keep code examples equivalent and link to the matching language. Maintain GitHub issue forms and pull request templates in English only. Record user-visible changes in the [changelog](CHANGELOG.md).

Please follow our [code of conduct](CODE_OF_CONDUCT.md) in discussions and reviews.
