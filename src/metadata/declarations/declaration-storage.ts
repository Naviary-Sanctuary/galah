import type {} from 'reflect-metadata';
import type { EntityClass, EntityOptions } from '../entity-metadata';
import type { ColumnDeclaration, ColumnOptions } from './column-declaration';

class DeclarationStorage {
  private readonly entities = new WeakMap<object, EntityOptions>();
  private readonly orders = new WeakMap<object, readonly string[]>();
  private readonly columnsByPrototype = new WeakMap<object, ColumnDeclaration[]>();

  addEntity(target: EntityClass, options: EntityOptions): void {
    if (this.entities.has(target)) throw new TypeError(`Duplicate @Entity() on ${target.name}.`);
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('@Entity() requires an options object.');
    }
    this.entities.set(target, Object.freeze({ ...options }));
  }

  isEntity(value: unknown): value is EntityClass {
    return typeof value === 'function' && this.entities.has(value);
  }

  getEntity(target: EntityClass): EntityOptions {
    const declaration = this.entities.get(target);
    if (!declaration) throw new TypeError(`Missing @Entity() on ${target.name}.`);
    return declaration;
  }

  setPrimaryKeyOrder(target: object, properties: readonly string[]): void {
    if (this.orders.has(target)) throw new TypeError('Duplicate @PrimaryKeyOrder().');
    this.orders.set(target, Object.freeze([...properties]));
  }

  getPrimaryKeyOrder(target: EntityClass): readonly string[] | undefined {
    return this.orders.get(target);
  }

  addColumn(prototype: object, propertyName: string | symbol, options: ColumnOptions, primary: boolean): void {
    if (typeof prototype === 'function' || typeof propertyName !== 'string') {
      throw new TypeError('A column must be an instance property with a string key.');
    }
    if (!options || typeof options !== 'object' || Array.isArray(options) || 'primary' in options) {
      throw new TypeError(`Invalid column options for ${propertyName}.`);
    }
    if (typeof Reflect.getOwnMetadata !== 'function') {
      throw new TypeError("Import 'reflect-metadata' before loading entities.");
    }
    const reflectedType: unknown = Reflect.getOwnMetadata('design:type', prototype, propertyName);
    const column: ColumnDeclaration = { ...options, propertyName, reflectedType, ...(primary && { primary: true }) };
    const columns = this.columnsByPrototype.get(prototype);
    if (columns) columns.push(column);
    else this.columnsByPrototype.set(prototype, [column]);
  }

  getColumns(prototype: object): readonly ColumnDeclaration[] {
    return this.columnsByPrototype.get(prototype) ?? [];
  }
}

export const declarationStorage = new DeclarationStorage();
