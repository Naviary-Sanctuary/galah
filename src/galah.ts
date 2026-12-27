import type { DatabaseType } from './adapters/column-type';
import { ConnectionPool } from './adapters/connection-pool';
import { EntityDiscovery } from './metadata/entity-discovery';
import { type EntityClass, EntityMetadata, type NamingStrategy } from './metadata/entity-metadata';

/**
 * Connection and entity mappings for one Galah instance.
 * Use `satisfies GalahOptions` to check a configuration while preserving its entity types.
 *
 * @example
 * ```ts
 * const options = {
 *   type: 'mysql',
 *   url: databaseUrl,
 *   entities: [Bird, Cage],
 * } satisfies GalahOptions;
 * ```
 */
export interface GalahOptions<Entry extends EntityClass | string = EntityClass | string> {
  /** Selects the database adapter and its native column defaults. */
  readonly type: DatabaseType;
  /** Connection URL starting with `mysql://`, `postgres://`, or `postgresql://` to match `type`. */
  readonly url: string;
  /**
   * Entity classes, glob patterns, or both. Galah imports matching modules and
   * registers each exported `@Entity()` class once. Relative globs use the working directory.
   * Use class references alone for the narrowest `getMetadata` parameter type.
   */
  readonly entities: readonly Entry[];
  /** Maps class and property names to database names when a decorator omits `name`. */
  readonly namingStrategy?: NamingStrategy;
}

/**
 * Owns the connection pool and resolved entity mappings for one database.
 * Create an instance with {@link Galah.initialize} and await {@link Galah.close} at shutdown.
 */
export class Galah<Registered extends EntityClass = EntityClass> {
  readonly #metadata: ReadonlyMap<EntityClass, EntityMetadata>;
  readonly #pool: ConnectionPool;

  private constructor(metadata: ReadonlyMap<EntityClass, EntityMetadata>, pool: ConnectionPool) {
    this.#metadata = metadata;
    this.#pool = pool;
  }

  /**
   * Validates entity mappings, opens a pool, and checks connectivity with `SELECT 1`.
   * Initialization leaves the database schema unchanged.
   *
   * Import `reflect-metadata` before loading entities. Bun uses its built-in SQL client.
   * On Node.js, install `mysql2` for MySQL or `pg` for PostgreSQL.
   *
   * @example
   * ```ts
   * const orm = await Galah.initialize({ type: 'postgres', url: databaseUrl, entities: [Bird] });
   * try {
   *   console.log(orm.getMetadata(Bird).tableName);
   * } finally {
   *   await orm.close();
   * }
   * ```
   */
  static async initialize<const Entry extends EntityClass | string>(
    options: GalahOptions<Entry>,
  ): Promise<Galah<Extract<Entry, string> extends never ? Extract<Entry, EntityClass> : EntityClass>> {
    const { type, url, entities, namingStrategy } = options;
    if (type !== 'mysql' && type !== 'postgres') throw new TypeError('Expected database type mysql or postgres.');
    if (!Array.isArray(entities)) throw new TypeError('Expected an array of entities or glob patterns.');
    const classes = await EntityDiscovery.discover(entities);
    const metadata = new Map<EntityClass, EntityMetadata>();
    const tables = new Set<string>();
    classes.forEach((entity) => {
      const mapping = new EntityMetadata(entity, type, namingStrategy);
      if (tables.has(mapping.tableName)) throw new TypeError(`Duplicate table "${mapping.tableName}".`);
      tables.add(mapping.tableName);
      metadata.set(entity, mapping);
    });
    return new Galah(metadata, await ConnectionPool.open(type, url));
  }

  /**
   * Returns the read-only mapping resolved for an entity class without querying the database.
   * @throws TypeError if this instance did not register the supplied class.
   * @example
   * ```ts
   * const { primaryColumns } = orm.getMetadata(Bird);
   * const keyNames = primaryColumns.map((column) => column.name);
   * ```
   */
  getMetadata(entity: Registered): EntityMetadata {
    const mapping = this.#metadata.get(entity);
    if (!mapping) throw new TypeError(`Entity ${entity.name} is not registered in this Galah instance.`);
    return mapping;
  }

  /** Releases the connection pool. Repeated calls wait for the same shutdown operation. */
  close(): Promise<void> {
    return this.#pool.close();
  }
}
