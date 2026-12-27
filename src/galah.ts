import type { DatabaseType } from './adapters/column-type';
import { ConnectionPool } from './adapters/connection-pool';
import { EntityDiscovery } from './metadata/entity-discovery';
import { type EntityClass, EntityMetadata, type NamingStrategy } from './metadata/entity-metadata';

export interface GalahOptions<Entry extends EntityClass | string = EntityClass | string> {
  readonly type: DatabaseType;
  readonly url: string;
  readonly entities: readonly Entry[];
  readonly namingStrategy?: NamingStrategy;
}

export class Galah<Registered extends EntityClass = EntityClass> {
  readonly #metadata: ReadonlyMap<EntityClass, EntityMetadata>;
  readonly #pool: ConnectionPool;

  private constructor(metadata: ReadonlyMap<EntityClass, EntityMetadata>, pool: ConnectionPool) {
    this.#metadata = metadata;
    this.#pool = pool;
  }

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

  getMetadata(entity: Registered): EntityMetadata {
    const mapping = this.#metadata.get(entity);
    if (!mapping) throw new TypeError(`Entity ${entity.name} is not registered in this Galah instance.`);
    return mapping;
  }

  close(): Promise<void> {
    return this.#pool.close();
  }
}
