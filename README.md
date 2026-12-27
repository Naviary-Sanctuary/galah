# Galah

**English** · [한국어](README.ko.md)

**You speak TypeScript. Galah speaks SQL.**

Galah is a TypeScript ORM for Bun and Node.js, built around the Data Mapper pattern. Define behavior on your domain classes, declare mappings with decorators, and persist changes explicitly with `save`.

> **In development** · You can build the package and its TypeScript declarations today. The package entry points do not yet export an ORM or CLI. The API examples below describe the [proposed design](docs/design.md).

[Build from source](#build-from-source) · [API preview](#api-preview) · [Design](docs/design.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

## Build from source

Use Bun 1.5.0, as pinned in [`mise.toml`](https://github.com/Naviary-Sanctuary/galah/blob/main/mise.toml). These steps require no database or environment variables.

```sh
git clone https://github.com/Naviary-Sanctuary/galah.git
cd galah
bun install --frozen-lockfile
bun run typecheck
bun run build
```

The build writes CommonJS and ESM entry points and their type declarations to `dist/`. See the [contribution guide](CONTRIBUTING.md) for formatting, Git hooks, and the full set of checks.

## API preview

### Managed entities and projections

To rename a bird, load a `Bird` instance, call its domain method, and save the change.

```ts
await orm.runInContext(async (entityManager) => {
  const bird = await entityManager.findOneOrFail(Bird, { where: { id: 42 } });

  bird.rename('Bori');
  await entityManager.save(bird);
});
```

Fetching the same bird by primary key within this context returns the same instance. `save(bird)` persists changes to that bird and follows only the cascades you explicitly enable.

For a list view, use `select` to get **plain objects containing only the requested fields**. Galah skips the Identity Map for these results. The example below uses the `entityManager` passed to the `runInContext` callback.

```ts
const birds = await entityManager.find(Bird, {
  select: { id: true, name: true, cage: { name: true } },
});

// Array<{ id: number, name: string, cage: { name: string } | null }>
```

| Task                           | API                                       | Result                                                       |
| ------------------------------ | ----------------------------------------- | ------------------------------------------------------------ |
| Save a new instance            | `save(bird)`                              | Inserts a row even if the instance already has a primary key |
| Save a managed instance        | `save(bird)`                              | Updates only the fields that changed                         |
| Update by primary key          | `update(Bird, { id }, { name })`          | Returns the affected row count without reloading the entity  |
| Create or update by unique key | `upsert(Bird, { where, create, update })` | Returns a managed instance                                   |

### Entities and initialization

The `galah` package includes the database adapters. Install the client for your database separately and import `reflect-metadata` before loading your entities.

#### TypeScript configuration

Merge these options into your existing `tsconfig.json`. Keep your project's `target` and `module` settings.

```json
{
  "compilerOptions": {
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "strict": true,
    "exactOptionalPropertyTypes": true
  }
}
```

- **Required for decorator-based type inference** — `experimentalDecorators` enables legacy decorators, and `emitDecoratorMetadata` emits the type information Galah reads at runtime.
- **Recommended for type safety** — Enable `strict` and `exactOptionalPropertyTypes` together. For a filter typed as `{ id?: number }`, TypeScript accepts `{}` but rejects `{ id: undefined }`.

#### Entity definitions

```ts
// entities.ts
import 'reflect-metadata';
import { Column, Entity, ManyToOne, PrimaryColumn } from 'galah';

@Entity()
export class Cage {
  @PrimaryColumn()
  id!: number;

  @Column()
  name!: string;
}

@Entity()
export class Bird {
  @PrimaryColumn()
  id!: number;

  @Column()
  name!: string;

  @Column()
  species!: string;

  @ManyToOne(() => Cage, { nullable: true })
  cage?: Cage | null;

  rename(name: string) {
    this.name = name;
  }
}
```

For a `number` property, `@Column()` defaults to an integer. Use `@Column({ type: 'float' })` to request the database's native floating-point type. Type-specific options require an explicit type, as in `@Column({ type: 'varchar', length: 80 })`. See [column options](docs/design.md#column-options).

The application and CLI share a configuration file. You can register entities using class references, glob patterns, or both. This example uses MySQL.

```ts
// galah.config.ts
import type { GalahOptions } from 'galah';
import { Bird, Cage } from './entities';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required.');

export default {
  type: 'mysql',
  url: databaseUrl,
  entities: [Bird, Cage],
  migrations: { path: './migrations' },
} satisfies GalahOptions;
```

```ts
// main.ts
import { Galah } from 'galah';
import configuration from './galah.config';
import { Bird } from './entities';

const orm = await Galah.initialize(configuration);

try {
  await orm.runInContext(async (entityManager) => {
    const bird = new Bird();
    bird.id = 42;
    bird.name = 'Coco';
    bird.species = 'Cockatiel';
    await entityManager.save(bird);
  });
} finally {
  await orm.close();
}
```

This example runs as a one-off script. In a server, initialize Galah once at startup, call `runInContext` for each request, and call `close` at shutdown. Initialization leaves the database schema unchanged.

### Type-safe QueryBuilder

```ts
const rows = await entityManager
  .createQueryBuilder(Bird, 'bird')
  .leftJoin('bird.cage', 'cage')
  .where('bird.id', '=', 42)
  .orderBy('cage.name', 'ASC')
  .select({ species: 'bird.species', cageName: 'cage.name' })
  .getMany();

// Array<{ species: string, cageName: string | null }>
```

TypeScript flags misspelled paths like `'bird.specise'`, references to `'cage.name'` before the join, and comparisons between a numeric field and a string. Since a `LEFT JOIN` can yield a row without a matching cage, the inferred type of `cageName` includes `null`. See [QueryBuilder and raw SQL](docs/design.md#querybuilder-and-raw-sql) for the limits of type inference.

### Transactions in service methods

```ts
import { Transactional, type Repository } from 'galah';
import { Bird } from './entities';

class BirdService {
  constructor(private readonly birdRepository: Repository<Bird>) {}

  @Transactional()
  async rename(id: number, name: string) {
    const bird = await this.birdRepository.findOneOrFail({ where: { id } });
    bird.rename(name);
    await this.birdRepository.save(bird);
  }
}
```

`@Transactional()` joins the current transaction or starts one if none exists. The injected repository resolves the active connection at call time. `TransactionManager` uses `AsyncLocalStorage` to propagate the same `TransactionContext` across calls, so service methods need no extra parameter. See [nested calls and rollback behavior](docs/design.md#transactions).

## Design and roadmap

The [implementation plan](docs/design.md#implementation-plan-and-verification) pairs each stage with scenarios to verify. For details, see [entity mapping](docs/design.md#entity-mapping), [queries and types](docs/design.md#queries-and-types), [writes and change tracking](docs/design.md#writes-and-change-tracking), [transactions](docs/design.md#transactions), and [migrations](docs/design.md#migrations).

## Contributing

We welcome reproducible bug reports, API proposals, and improvements to either language edition. Read the [contribution guide](CONTRIBUTING.md) and [code of conduct](CODE_OF_CONDUCT.md) before opening a pull request.

Report vulnerabilities privately using the [security policy](SECURITY.md).

## License

[MIT](LICENSE) © Naviary Sanctuary
