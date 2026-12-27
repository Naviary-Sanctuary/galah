import { expect, test } from 'bun:test';
import { ColumnMetadata } from '../../src/metadata/column-metadata';

test('resolves reflected scalar types and keeps date defaults local to each adapter', () => {
  const property = { propertyName: 'hatchedAt', reflectedType: Date };
  expect(new ColumnMetadata('mysql', 'Bird', property, 'hatched_at')).toMatchObject({ type: 'datetime', precision: 3 });
  expect(new ColumnMetadata('postgres', 'Bird', property, 'hatched_at')).toMatchObject({
    type: 'timestamptz',
    precision: 3,
  });
  expect(property).not.toHaveProperty('type');

  const name = new ColumnMetadata('mysql', 'Bird', { propertyName: 'name', reflectedType: String }, 'name');
  expect(name).toMatchObject({ type: 'varchar', length: 255, nullable: false, primary: false });
  const active = new ColumnMetadata('postgres', 'Bird', { propertyName: 'active', reflectedType: Boolean }, 'active');
  expect(active.type).toBe('boolean');
});

test('requires an explicit type if decorator metadata is ambiguous', () => {
  const column = { propertyName: 'hatchedOn', reflectedType: Object };
  expect(() => new ColumnMetadata('mysql', 'Bird', column, 'hatchedOn')).toThrow('Bird.hatchedOn');
  expect(new ColumnMetadata('mysql', 'Bird', { ...column, type: 'date' }, 'hatchedOn').type).toBe('date');
});

test('validates native type support and option ranges before making a connection', () => {
  const column = { propertyName: 'value', reflectedType: Number };
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, type: 'jsonb' }, 'value')).toThrow('jsonb');
  expect(() => new ColumnMetadata('postgres', 'Bird', { ...column, type: 'mediumtext' }, 'value')).toThrow(
    'mediumtext',
  );
  expect(() => new ColumnMetadata('postgres', 'Bird', { ...column, type: 'int', unsigned: true }, 'value')).toThrow(
    'unsigned',
  );
  expect(
    () => new ColumnMetadata('mysql', 'Bird', { ...column, type: 'decimal', precision: 4, scale: 5 }, 'value'),
  ).toThrow('scale');
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, type: 'decimal', precision: 66 }, 'value')).toThrow(
    'precision',
  );
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, type: 'varchar', length: -1 }, 'value')).toThrow(
    'length',
  );
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, type: 'varchar', length: 1.5 }, 'value')).toThrow(
    'length',
  );
  expect(
    new ColumnMetadata('postgres', 'Bird', { ...column, type: 'numeric', precision: 80, scale: 4 }, 'value'),
  ).toMatchObject({ precision: 80, scale: 4 });
});

test('rejects invalid combinations from JavaScript even when the reflected type would fit', () => {
  const column = { propertyName: 'name', reflectedType: String };
  // @ts-expect-error JavaScript callers can specify scale without precision.
  expect(() => new ColumnMetadata('postgres', 'Bird', { ...column, type: 'numeric', scale: 2 }, 'name')).toThrow(
    'precision',
  );
  // @ts-expect-error JavaScript callers can omit the required type.
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, length: 24 }, 'name')).toThrow('explicit type');
  // @ts-expect-error JavaScript callers can use options from a different type.
  expect(() => new ColumnMetadata('postgres', 'Bird', { ...column, type: 'date', length: 24 }, 'name')).toThrow(
    'length',
  );
  // @ts-expect-error JavaScript callers can exceed the temporal precision limit.
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, type: 'timestamp', precision: 7 }, 'name')).toThrow(
    'precision',
  );
  // @ts-expect-error JavaScript callers can provide malformed values.
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...column, nullable: 'yes' }, 'name')).toThrow('nullable');
});
