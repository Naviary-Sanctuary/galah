# Galah design

**English** · [한국어](design.ko.md)

This document describes the proposed public API and the rules its implementation must follow. It uses the `Bird` and `Cage` entities from the [README](../README.md). See the [changelog](../CHANGELOG.md) for current progress.

## Design principles

| Reference                                                                                                                                  | How Galah applies it                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| [TypeORM QueryBuilder](https://typeorm.io/docs/query-builder/select-query-builder/) and [SQL tag](https://typeorm.io/docs/guides/sql-tag/) | Decorators define mappings. A fluent API checks field paths, while a separate SQL tag accepts handwritten SQL.      |
| [MikroORM Identity Map](https://mikro-orm.io/docs/identity-map) and [transaction propagation](https://mikro-orm.io/docs/transactions)      | Each request has its own identity map. The caller decides when to persist changes by calling `save`.                |
| [Prisma’s result types](https://www.prisma.io/docs/orm/v7/prisma-client/type-safety)                                                       | A projection exposes only the selected fields in its return type. Partial results never overwrite managed entities. |

Public APIs and examples use full names such as `entityManager`, `queryBuilder`, `repository`, and `transactionContext`. Widely used abbreviations such as SQL, ORM, and UUID are fine.

Maintain project documentation in English (`name.md`) and Korean (`name.ko.md`). Update both versions together. Link to the other language at the top of each file and keep internal links in the reader’s language. Maintain GitHub issue forms and pull request templates in English only.

## Entity mapping

### Registration and naming

- `Galah.initialize(configuration)` accepts both class references and glob patterns. If both identify the same class, Galah registers it once.
- An explicit `name` takes precedence for tables and columns. Otherwise, Galah applies the configured naming strategy. The default preserves class and property names.
- Initialization validates duplicate mappings, unresolved types, database-specific options, and the presence and order of primary keys without constructing entities. Validation for relations, indexes, and constraints will accompany those features.
- `orm.getMetadata(Bird)` returns the read-only mapping registered for that class on this instance. It exposes the physical `tableName`, `columns` in declaration order, and `primaryColumns` in key order. Each column includes its property name (`propertyName`) and physical name (`name`).
- The public query API takes entity property names. Galah resolves them to physical database names when generating SQL.

### Types and defaults

Use `@Column({ type: 'float' })` to request a native database type. The property still has the TypeScript type `number`. When you omit `type`, the adapter chooses a default from the property's reflected `design:type` at initialization.

| Declaration | Default mapping                                        |
| ----------- | ------------------------------------------------------ |
| `string`    | `varchar(255)`                                         |
| `number`    | `integer`                                              |
| `boolean`   | `boolean`                                              |
| `Date`      | `DATETIME(3)` on MySQL, `timestamptz(3)` on PostgreSQL |

The decorator records the explicit `type` and the reflected type separately. TypeScript checks the spelling of known native type names. At initialization, the configured adapter validates support for the requested type and handles conversion between JavaScript and database values. An unsupported type fails initialization. For example, `mediumtext` is specific to databases that support it, such as MySQL.

Columns default to `NOT NULL`. Use `nullable: true` to allow SQL NULL. The TypeScript `?` modifier alone has no effect on the schema.

#### Column options

You can omit `type` when using only common options such as `name` and `nullable`. Type-specific options such as `length`, `precision`, `scale`, and `unsigned` require an explicit, compatible `type`. This lets TypeScript check the combination before the decorator runs.

| Declaration                                            | Result                                                     |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| `@Column({ name: 'display_name' })`                    | Infer the database type from the property                  |
| `@Column({ type: 'varchar', length: 80 })`             | Request `varchar(80)`                                      |
| `@Column({ type: 'decimal', precision: 8, scale: 2 })` | Request `decimal(8, 2)`                                    |
| `@Column({ type: 'integer', unsigned: true })`         | Request an unsigned integer on a database that supports it |
| `@Column({ length: 80 })`                              | Type error because `type` is missing                       |
| `@Column({ type: 'date', length: 80 })`                | Type error because `date` does not accept `length`         |

At initialization, the adapter also checks option combinations and value ranges, including inputs from JavaScript. For example, a decimal column requires `precision` when `scale` is specified, and `scale` cannot exceed `precision`.

#### Type aliases

```ts
export type CalendarDate = string;
export const CalendarDate = String;
```

```ts
import { CalendarDate } from './calendar-date';

@Entity()
class HatchRecord {
  @PrimaryColumn()
  id!: number;

  @Column()
  label!: CalendarDate;

  @Column({ type: 'date' })
  hatchedOn!: CalendarDate;
}
```

Both properties use the same TypeScript alias. The adapter maps `label` to `varchar(255)` when its reflected type is `String`. The explicit `type: 'date'` maps `hatchedOn` to SQL `date`.

The tool that compiles legacy decorators determines the emitted `design:type`. If Bun reports `Object` for a type alias, export a value with the same name and use a regular import as shown above, or specify `@Column({ type: 'varchar' })` for a text column. An `import type` declaration removes the runtime value. Initialization fails if the adapter cannot resolve the mapping.

### Primary keys

- With `@PrimaryColumn()`, the application supplies the value by default. Database generation strategies such as auto-increment require explicit configuration.
- For a domain-specific key generator, supply a subclass of the abstract `PrimaryKeyGenerator` class. A standalone function is not a valid generator.
- Once assigned, a key is immutable. On save, Galah writes a database-generated key back to the instance and registers it in the Identity Map.
- Composite keys follow the declaration order of the `@PrimaryColumn()` properties unless the class specifies an order such as `@PrimaryKeyOrder('sanctuaryId', 'ringNumber')`. Lookup objects can list those properties in any order. The Identity Map uses the mapped order to compare keys.

## Execution scope and connections

Bun uses its built-in SQL client for both databases. Node.js loads `mysql2` for `type: 'mysql'` and `pg` for `type: 'postgres'`. After validating mappings, Galah opens the pool and checks the connection with `SELECT 1`. Initialization runs no DDL. If the check fails, Galah closes the pool and propagates the error. Repeated calls to `orm.close()` wait for the same shutdown operation.

| Scope                       | State                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `Galah` instance            | Configuration, metadata, database adapter, connection pool                               |
| Request or independent task | `EntityManager`, Identity Map, Unit of Work, snapshots for change tracking               |
| Transaction                 | `TransactionContext`, dedicated connection, the task’s EntityManager, transaction status |

Servers call `orm.runInContext` at the start of each request. A standalone script can use `orm.createEntityManager()` to create an isolated scope directly. Accessing `orm.entityManager` outside a context fails because Galah has no global Identity Map.

A request does not automatically start a transaction or reserve a connection for its lifetime. Ordinary queries use the pool. All statements in a transaction use the same connection. `orm.close()` shuts down the pool Galah owns.

## Queries and types

### Managed instances and projections

| Query                                                           | Result                                    | Change tracking                                                                  |
| --------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------- |
| `find`, `findOneOrFail`, or `getMany` without a field selection | Entity instances                          | The same entity type and primary key resolve to the same instance within a scope |
| Full relation loading with `relations` or `leftJoinAndSelect`   | Entity instances with populated relations | Includes fully loaded relations                                                  |
| Explicit `select`                                               | Plain objects with the selected fields    | None                                                                             |
| Raw SQL                                                         | Database rows                             | None                                                                             |

```ts
const [bird] = await entityManager.find(Bird, {
  where: { id: 42 },
  select: { id: true, cage: { name: true } },
});

if (bird) {
  await entityManager.update(Bird, { id: bird.id }, { name: 'Bori' });
}
```

Here, `bird.cage` has type `{ name: string } | null`. Intersecting a partial result with `Bird` would expose fields and methods that the query did not return. Galah constructs a separate result type instead. To update a row from a projection, use its primary key with `update` as shown above. Projections cannot be passed to `save`.

### Filters and pagination

```ts
const page = await entityManager.find(Bird, {
  where: { id: MoreThan(10) },
  order: { species: 'ASC' },
  cursor: { first: 20 },
});
```

- Properties in a filter object combine with AND. An array of filter objects combines with OR. Operators such as `MoreThan` and `And` check their input types.
- In read filters, Galah omits `undefined` and translates `null` to `IS NULL`. A single filter object that becomes empty can match every row. In an OR array, Galah drops empty branches. An array with no valid branches matches no rows.
- Use `skip` and `take` for offset pagination or the `cursor` option on `find` for cursor pagination. The two modes are mutually exclusive. A cursor query returns `items` and navigation cursors. Use `first` with `after` to move forward and `last` with `before` to move backward.
- The order of properties in `order` sets sort priority. To break ties, Galah appends missing primary key columns in mapped order, each sorted `ASC`. The cursor stores the sort values and primary key. Comparisons account for traversal direction and NULL ordering.
- Galah reads one extra row to check for another page, avoiding a full `COUNT`. Cursors preserve the database’s original timestamp precision, including microseconds that a JavaScript `Date` would lose.

### QueryBuilder and raw SQL

`find` and QueryBuilder share the same rules for filtering, sorting, pagination, and result mapping. The builder’s type tracks the root entity and each alias introduced by a join. Field paths have no overload that accepts an arbitrary `string`.

```ts
const queryBuilder = entityManager.createQueryBuilder(Bird, 'bird');

queryBuilder.select('bird.species');
queryBuilder.leftJoin('bird.cage', 'cage').orderBy('cage.name', 'ASC');
```

| When Galah checks     | Examples it rejects                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| At compile time       | `select('bird.specise')`, `leftJoin('bird.name', 'cage')`, or `orderBy('cage.name', 'ASC')` before joining `cage` |
| At compile time       | `where('bird.id', '=', '42')`, `select('bird.rename')`, `select('COUNT(*)')`                                      |
| Before SQL generation | Unmapped class properties and invalid dynamic inputs                                                              |

TypeScript’s `keyof` cannot tell which properties have mapping decorators. Galah checks field paths and value types at compile time and validates them against the actual metadata at runtime. The same field path checks apply to `GROUP BY`, `HAVING`, aggregates, subqueries, and common table expressions (CTEs). Use `getQuery()` and `getQueryAndParameters()` to inspect the generated SQL.

```ts
const rows = await entityManager.sql`
  SELECT species, COUNT(*) AS birdCount
  FROM Bird
  WHERE id > ${minimumId}
  GROUP BY species
`;
```

The SQL tag binds interpolated values as database parameters. Table and column names cannot be bound as values. For raw SQL, Galah skips entity path checks, result type validation, write filter checks, entity hooks, and Identity Map synchronization. Rows default to `Record<string, unknown>`. Raw SQL still uses the current transaction’s connection.

## Relations and loading

Specify the target of a relation with a callback such as `@ManyToOne(() => Cage)`. The `design:type` of an array does not preserve its element type, so many-to-many relations also need an explicit target.

```ts
// Only the relation fields are shown.
class Bird {
  @ManyToMany(() => Tag)
  tags!: Tag[];
}

class Tag {
  @ManyToMany(() => Bird, (bird) => bird.tags)
  birds!: Bird[];
}
```

- Galah creates the default join table from the owning side. Use `@JoinTable` only to customize its name or columns. If the association has its own attributes, model it as a separate entity.
- The default loading strategy is Balanced. Galah joins to-one relations and loads collections in separate queries using the parent keys. Explicit `leftJoin` and `innerJoin` calls support filtering and sorting. Methods such as `leftJoinAndSelect` also populate the relation.
- Entity results retain their declared types. At runtime, an unloaded relation is `undefined`, a loaded to-one relation with no match is `null`, and an empty collection is `[]`. Declare a property as `cage?: Cage | null` to express the distinction in TypeScript.
- Cascades are off by default. Enable `insert` and `update` independently. Changing a link between existing entities is a separate operation from saving the related entities themselves. Conflicting assignments on the two sides raise an error.
- Galah infers removals only when it can compare against a snapshot of the entire collection. A filtered or unloaded collection cannot justify a deletion. For many-to-many relations, Galah removes the join row. For foreign keys, it respects nullability and `orphanRemoval`.
- Foreign keys default to `onDelete: 'RESTRICT'`. Specify `CASCADE` or `SET NULL` explicitly. Initialization fails if a required relation specifies `SET NULL`.

## Writes and change tracking

### Save and remove

The Unit of Work compares each managed instance with its snapshot. Calling `save` executes SQL for the target immediately. Unsaved changes to unrelated managed instances remain pending.

| Target                                   | Behavior                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| New instance                             | Insert even if the instance already has a primary key. Report a conflict if that key already exists.      |
| Managed instance loaded or saved earlier | Update only changed columns. If nothing changed, skip SQL and leave the modification timestamp untouched. |
| Array of instances                       | Save all instances in one atomic operation.                                                               |
| Removed managed instance                 | Evict it from the Identity Map. Saving the same object again must never silently insert a new row.        |

Galah bypasses the constructor when loading an entity so that creation logic does not run on every read. You can supply a factory to reconstitute domain objects.

`@CreatedAtColumn` and `@UpdatedAtColumn` use the database clock. With `@VersionColumn`, Galah checks the previous version when updating or removing a managed instance. The domain supplies application-specific information such as who made the change.

`@AfterLoad` runs after Galah reconstitutes an entity. Entity saves and removals trigger the relevant hooks among `@BeforeInsert`, `@AfterInsert`, `@BeforeUpdate`, `@AfterUpdate`, `@BeforeRemove`, and `@AfterRemove`. The enclosing transaction can still roll back after an After hook runs. Galah does not provide `afterTransactionCommit`.

### Direct writes and filter validation

| Input                                | `undefined`                                              | `null`                                  |
| ------------------------------------ | -------------------------------------------------------- | --------------------------------------- |
| Read filter                          | Omit the condition                                       | `IS NULL`                               |
| Filter for `update` or `delete`      | Reject even inside nested filters and operator arguments | `IS NULL`                               |
| Data for a direct update             | Omit the field                                           | Store SQL NULL if the column allows it  |
| Regular column on a new instance     | Omit from the INSERT so the database default can apply   | Store SQL NULL if the column allows it  |
| Existing value on a managed instance | Reject changing a loaded value to `undefined`            | Clear the value if the column allows it |

```ts
// Narrow the type of id before using it in a write filter.
if (id === undefined) throw new Error('A bird ID is required.');

const affected = await entityManager.update(Bird, { id }, { name: 'Coco' }, { refresh: true });
```

An explicit `undefined` in a write filter is a type error. Enable [exactOptionalPropertyTypes](https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html) to distinguish omitted optional properties from those set to `undefined`. Galah also rejects invalid input before generating SQL, including values passed through a type assertion or JavaScript. Dropping `id` from `{ species: 'Cockatiel', id: undefined }` could change every cockatiel’s record, so Galah rejects the entire query.

- `update` and `delete` return the number of affected rows. They reject empty filter objects. Use `updateAll` or `deleteAll` to target every row. An empty array of targets affects zero rows. An update with no fields left after omissions raises an error.
- Direct writes skip entity hooks. A direct update still increments the version column. For optimistic locking, include the expected version in the filter and check the affected row count.
- With the default `refresh: false`, Galah skips reloading managed instances after a direct update. With `refresh: true`, database values replace the instance’s fields and snapshot, potentially discarding local edits. Galah stops tracking objects whose deletion it confirms.

### Upsert

```ts
const bird = await entityManager.upsert(Bird, {
  where: { id: 42 },
  create: { name: 'Coco', species: 'Cockatiel' },
  update: { name: 'Bori' },
});
```

The `where` clause must identify a complete primary key or exactly one unique key. Galah rejects `undefined` key values and ambiguous conflict targets. On adapters that support partial unique indexes, the declared predicate must also match. On insert, Galah merges the key values into `create`. For an existing row, it applies `update`. If no update fields remain after omissions, Galah returns the existing row unchanged.

An upsert returns a managed instance and reuses the object already tracked for the same primary key. If an incoming change would overwrite an unsaved change to the same field, the operation fails. The write must roll back even if the conflict only becomes apparent after SQL execution. Unsaved changes to other fields remain pending. Set `refresh: true` to allow database values to overwrite local edits.

## Transactions

### Responsibilities and propagation

Each Galah instance has a `TransactionManager` that owns an `AsyncLocalStorage<TransactionContext>`. Each transaction has exactly one `TransactionContext` instance. Galah needs no separate container or provider.

| Component                                    | Responsibility                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `@Transactional()` and transaction callbacks | Delegate to the same TransactionManager                                                                               |
| `TransactionManager`                         | Decide whether to join an existing transaction, acquire and release connections, and issue BEGIN, COMMIT, or ROLLBACK |
| `TransactionContext`                         | Hold the connection and EntityManager references, enforce the rollback-only flag, and prevent reuse after completion  |
| `AsyncLocalStorage`                          | Propagate the same context reference across asynchronous calls                                                        |

The connection and EntityManager references are fixed at construction. `TransactionContext` keeps its state private and allows transitions only through its methods. Once set, the rollback-only flag cannot be cleared. A context cannot become active again after a commit or rollback.

[TypeORM](https://typeorm.io/docs/transactions/) and [Prisma](https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions) pass an object to the transaction callback for use throughout the transaction. Galah follows [MikroORM’s propagation model](https://mikro-orm.io/docs/transactions) more closely. An injected repository resolves the current scope at call time, so domain service methods need no extra context parameter.

### REQUIRED propagation and rollback

The default propagation mode is `REQUIRED`. A call joins the active transaction for the same Galah instance. If none exists, the outermost call acquires a dedicated connection, issues `BEGIN`, and propagates a new context with [AsyncLocalStorage.run](https://nodejs.org/api/async_context.html). All participating repositories, QueryBuilder operations, and raw SQL statements use that connection.

Suppose `registerBird` calls `assignCage`, and both methods use `@Transactional()`.

1. `registerBird` starts a transaction and saves a bird.
2. `assignCage` joins the same context. If an exception escapes this method, the TransactionManager calls `markRollbackOnly()`.
3. Even if `registerBird` catches the exception and returns normally, the TransactionManager checks `isRollbackOnly()` at the outer boundary, rolls back the transaction, and reports failure to the caller. The database retains no record of the new bird.
4. Only the outermost call can commit, and only on success. It closes the context and releases the connection on every exit path.

Committing does not automatically save changes to other instances. On rollback, Galah restores the previous state of generated values it assigned, fields it refreshed, snapshots, and Identity Map entries, including removals. It cannot undo arbitrary changes to JavaScript objects or retract external requests.

Operations launched with `Promise.all` inside a transaction share its context. Independent parallel tasks each have their own execution scope and change tracking. They never overwrite a shared transaction field on the request object. Asynchronous work that inherits a closed context cannot reuse the released connection or continue writing on another connection.

## Schema and errors

- `@Index` supports single-column and composite indexes. Composite indexes preserve column order and each column’s `ASC` or `DESC` direction. Galah does not add an index for every foreign key.
- Use `unique: true` for a single column or `@Unique` on the class. Declare partial index predicates statically on adapters that support them. `@Check` accepts a condition object or an expression callback.
- Explicit names take precedence. Galah derives automatic names from physical table and column names. When shortening a name or resolving a collision, it generates the same suffix for the same input. Invalid explicit names raise an error.
- Galah maps database constraint violations to subclasses of `ConstraintError`, such as `UniqueConstraintError` for a uniqueness violation. It preserves the original error as `cause` and exposes the constraint, table, and column names when the driver provides them.

### Adapter behavior example

The MySQL configuration in the README illustrates how a database affects these rules.

- Each transaction uses [one session](https://dev.mysql.com/doc/refman/8.4/en/commit.html). Write timestamps use [the start of the statement](https://dev.mysql.com/doc/refman/8.4/en/date-and-time-functions.html), and cursors preserve [fractional seconds](https://dev.mysql.com/doc/refman/8.4/en/fractional-seconds.html). When persistence is implemented, the adapter will write and read [`DATETIME(3)`](https://dev.mysql.com/doc/refman/8.4/en/datetime.html) values in UTC.
- [`ON DUPLICATE KEY UPDATE`](https://dev.mysql.com/doc/refman/8.4/en/insert-on-duplicate.html) can match any unique key. Reject writes that could update a different row from the one identified by the requested key.
- MySQL can create a [required foreign key index](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html) automatically. Reject partial indexes at initialization because [index definitions](https://dev.mysql.com/doc/refman/8.4/en/create-index.html) cannot include a `WHERE` clause.

## Migrations

Galah combines [versioned schema snapshots](https://mikro-orm.io/docs/migrations) with TypeScript migration classes that define `up()` and `down()`. Each migration version has its own schema snapshot. The Unit of Work keeps separate snapshots to track entity changes.

| CLI                                           | Behavior                                                                                                 |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `bunx galah migration:create AddBandNumber`   | Create a blank migration for manual editing                                                              |
| `bunx galah migration:generate AddBandNumber` | Compare the latest schema snapshot with the current entities and generate a migration and a new snapshot |
| `bunx galah migration:run`                    | Apply pending migrations                                                                                 |
| `bunx galah migration:revert`                 | Run `down()` on the most recently applied migration                                                      |
| `bunx galah migration:status`                 | Compare migration files with the database’s migration history                                            |
| `bunx galah migration:check`                  | Compare the live database schema with the snapshot of the most recently applied migration                |

If you have generated migrations through 004 but applied only through 002, Galah uses 004 to generate the next migration and 002 to check the database. Pending migrations 003 and 004 do not count as schema drift.

Generating a migration and applying it are separate steps. Galah flags ambiguous renames and changes that could cause data loss for review. After editing SQL by hand, apply the full migration history to an empty database and compare the resulting schema with the snapshot.

## Logging

Galah logs `error` and `warn` by default. You can also enable `query`, `query-parameters`, `slow-query`, `schema`, `migration`, and `debug`. Set `slowQueryThreshold` in milliseconds. By default, logs omit bound values and sensitive database error details. Applications can supply a custom logger class.

## Implementation plan and verification

The stages below group planned work by the behavior that can be verified at each step.

| Stage | Scope                             | Key verification scenarios                                                                                                                                                                        |
| ----- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Package and metadata              | Check mappings in Bun’s TypeScript runtime and in `tsc` builds. Cover type aliases, nullability, composite key order, and duplicate registration.                                                 |
| 2     | Database adapters and queries     | Check path completion and compile-time errors for invalid aliases. Verify SQL identifiers, parameter binding, and safeguards for write filters.                                                   |
| 3     | EntityManager and change tracking | Verify object identity within a scope, isolation between requests, saves with no changes, version conflicts, projections, and direct writes.                                                      |
| 4     | Transactions and hooks            | Verify that caught failures in nested transactions still trigger a full rollback. Check isolation between parallel requests, restoration of generated keys and snapshots, and connection release. |
| 5     | Relations and pagination          | Guard against accidental deletions after partial loads and duplicate entities from joins. Check for skipped or repeated rows when sort values tie, contain NULL, or differ by microseconds.       |
| 6     | Migrations and CLI                | Distinguish pending migrations from schema drift. Apply the full history to an empty database, revert the last migration, and reapply it.                                                         |
