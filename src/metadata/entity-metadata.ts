import { columnRules, type DatabaseType } from '../adapters/column-type';
import { ColumnMetadata } from './column-metadata';
import { declarationStorage, type ColumnDeclaration } from './declarations';

/** A domain class such as `Bird`. Its constructor may be private or require arguments. */
export interface EntityClass {
  /** Class name used as the default table name. */
  readonly name: string;
  /** Prototype where decorators record instance property mappings. */
  readonly prototype: object;
}

/** Table mapping options accepted by `@Entity()`. */
export interface EntityOptions {
  /** Explicit table name. Takes precedence over the naming strategy and class name. */
  readonly name?: string;
}

/**
 * Supplies database names for mappings without an explicit `name`.
 * Omitted methods preserve the original class or property name.
 *
 * @example
 * ```ts
 * const namingStrategy: NamingStrategy = {
 *   tableName: (className) => className.toLowerCase(),
 * };
 * ```
 */
export interface NamingStrategy {
  /** Converts a domain class name into a table name. */
  tableName?(className: string): string;
  /** Converts a domain property name into a column name. */
  columnName?(propertyName: string): string;
}

/** Read-only table mapping returned by `orm.getMetadata(Bird)` for the configured database. */
export class EntityMetadata {
  /** Database table name after applying explicit names and the naming strategy. */
  readonly tableName: string;
  /** All mapped columns in declaration order, starting with inherited properties. */
  readonly columns: readonly ColumnMetadata[];
  /** Primary columns in key order, including any override from `@PrimaryKeyOrder()`. */
  readonly primaryColumns: readonly ColumnMetadata[];

  constructor(target: EntityClass, database: DatabaseType, namingStrategy?: NamingStrategy) {
    const options = declarationStorage.getEntity(target);
    this.tableName =
      options.name !== undefined
        ? options.name
        : namingStrategy?.tableName
          ? namingStrategy.tableName(target.name)
          : target.name;
    if (typeof this.tableName !== 'string' || !this.tableName.trim() || this.tableName.includes('\0')) {
      throw new TypeError(`Invalid table name for ${target.name}.`);
    }

    const declarations: ColumnDeclaration[] = [];
    let prototype: object | null = target.prototype;
    while (prototype && prototype !== Object.prototype) {
      declarations.unshift(...declarationStorage.getColumns(prototype));
      prototype = Object.getPrototypeOf(prototype);
    }

    const properties = new Set<string>();
    const names = new Set<string>();
    this.columns = Object.freeze(
      declarations.map((declaration) => {
        const { propertyName } = declaration;
        if (properties.has(propertyName))
          throw new TypeError(`Duplicate column declaration for ${target.name}.${propertyName}.`);
        properties.add(propertyName);
        const name =
          declaration.name !== undefined
            ? declaration.name
            : namingStrategy?.columnName
              ? namingStrategy.columnName(propertyName)
              : propertyName;
        const column = new ColumnMetadata(database, target.name, declaration, name);
        const key = columnRules[database].caseSensitiveColumns ? name : name.toLowerCase();
        if (names.has(key)) throw new TypeError(`Duplicate column "${name}" on ${target.name}.`);
        names.add(key);
        return column;
      }),
    );

    const primary = this.columns.filter((column) => column.primary);
    if (!primary.length) throw new TypeError(`Missing @PrimaryColumn() on ${target.name}.`);
    const order = declarationStorage.getPrimaryKeyOrder(target);
    if (
      order &&
      (order.length !== primary.length ||
        new Set(order).size !== primary.length ||
        primary.some((column) => !order.includes(column.propertyName)))
    ) {
      throw new TypeError(`@PrimaryKeyOrder on ${target.name} must list each primary property exactly once.`);
    }
    if (order) primary.sort((a, b) => order.indexOf(a.propertyName) - order.indexOf(b.propertyName));
    this.primaryColumns = Object.freeze(primary);
    Object.freeze(this);
  }
}
