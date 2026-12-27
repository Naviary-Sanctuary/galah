import { columnRules, type DatabaseType } from '../adapters/column-type';
import { ColumnMetadata } from './column-metadata';
import { declarationStorage, type ColumnDeclaration } from './declarations';

export interface EntityClass {
  readonly name: string;
  readonly prototype: object;
}

export interface EntityOptions {
  readonly name?: string;
}

export interface NamingStrategy {
  tableName?(className: string): string;
  columnName?(propertyName: string): string;
}

export class EntityMetadata {
  readonly tableName: string;
  readonly columns: readonly ColumnMetadata[];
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
