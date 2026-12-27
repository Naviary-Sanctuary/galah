import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { Column, Entity, PrimaryColumn, PrimaryKeyOrder } from '../../src/decorators';
import { EntityMetadata } from '../../src/metadata/entity-metadata';

test('maps inherited columns once and keeps each naming strategy isolated', () => {
  class Identified {
    @PrimaryColumn()
    id!: number;
  }

  @Entity()
  class Bird extends Identified {
    @Column()
    commonName!: string;

    @Column({ name: 'scientific_name', type: 'varchar', length: 80 })
    scientificName!: string;

    constructor() {
      super();
      throw new Error('Must not be constructed.');
    }
  }
  const named = new EntityMetadata(Bird, 'mysql', {
    tableName: (name) => name.toLowerCase(),
    columnName: (name) => name.toUpperCase(),
  });
  const defaults = new EntityMetadata(Bird, 'postgres');
  expect(named.tableName).toBe('bird');
  expect(named.columns.map((column) => column.name)).toEqual(['ID', 'COMMONNAME', 'scientific_name']);
  expect(defaults.tableName).toBe('Bird');
  expect(defaults.columns.map((column) => column.name)).toEqual(['id', 'commonName', 'scientific_name']);
  expect(defaults.primaryColumns[0]).toMatchObject({ propertyName: 'id', type: 'integer', primary: true });
  expect(defaults.columns[2].length).toBe(80);
  expect(Object.isFrozen(named)).toBe(true);
  expect(Object.isFrozen(named.columns)).toBe(true);
  expect(Object.isFrozen(named.primaryColumns)).toBe(true);
  expect(Object.isFrozen(named.columns[0])).toBe(true);
});

test('primary key order uses property names without changing physical column order', () => {
  @Entity()
  class Registration {
    @PrimaryColumn({ name: 'band_id' })
    band!: string;

    @PrimaryColumn()
    aviaryId!: number;
  }
  @Entity({ name: 'bands' })
  @PrimaryKeyOrder('aviaryId', 'band')
  class OrderedRegistration extends Registration {}
  const original = new EntityMetadata(Registration, 'mysql');
  const reordered = new EntityMetadata(OrderedRegistration, 'mysql', { tableName: () => 'ignored' });
  expect(original.primaryColumns.map((column) => column.name)).toEqual(['band_id', 'aviaryId']);
  expect(reordered.tableName).toBe('bands');
  expect(reordered.primaryColumns.map((column) => column.name)).toEqual(['aviaryId', 'band_id']);
  expect(reordered.primaryColumns[0]).toBe(reordered.columns[1]);
});

test('rejects missing, nullable and incorrectly ordered primary keys', () => {
  @Entity()
  class Missing {}
  @Entity()
  class Nullable {
    // @ts-expect-error Simulate a nullable key from JavaScript.
    @PrimaryColumn({ nullable: true })
    id!: number;
  }
  @Entity()
  @PrimaryKeyOrder('name')
  class WrongKey {
    @PrimaryColumn() id!: number;
    @Column() name!: string;
  }
  @Entity()
  @PrimaryKeyOrder('id', 'id')
  class DuplicateKey {
    @PrimaryColumn() id!: number;
    @PrimaryColumn() band!: string;
  }
  expect(() => new EntityMetadata(Missing, 'mysql')).toThrow('Missing @PrimaryColumn');
  expect(() => new EntityMetadata(Nullable, 'mysql')).toThrow('nullable');
  expect(() => new EntityMetadata(WrongKey, 'postgres')).toThrow('@PrimaryKeyOrder');
  expect(() => new EntityMetadata(DuplicateKey, 'postgres')).toThrow('@PrimaryKeyOrder');
});

test('rejects duplicate mappings and empty names', () => {
  @Entity()
  class Repeated {
    @Column()
    @PrimaryColumn()
    id!: number;
  }
  @Entity()
  class Collision {
    @PrimaryColumn() id!: number;
    @Column({ name: 'id' }) band!: string;
  }
  @Entity({ name: '' })
  class Empty {}
  expect(() => new EntityMetadata(Repeated, 'mysql')).toThrow('Duplicate column declaration');
  expect(() => new EntityMetadata(Collision, 'postgres')).toThrow('Duplicate column');
  expect(() => new EntityMetadata(Empty, 'mysql')).toThrow('Invalid table name');
});
