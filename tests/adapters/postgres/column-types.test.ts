import { expect, test } from 'bun:test';
import { ColumnMetadata } from '../../../src/metadata/column-metadata';

test('checks PostgreSQL native aliases and numeric precision independently of MySQL', () => {
  const column = { propertyName: 'value', reflectedType: Number };
  const bit = { ...column, type: 'bit varying', length: 65 } as const;
  expect(new ColumnMetadata('postgres', 'Bird', bit, 'value').length).toBe(65);

  const numeric = { ...column, type: 'numeric', precision: 1000, scale: 31 } as const;
  expect(new ColumnMetadata('postgres', 'Bird', numeric, 'value').precision).toBe(1000);
  expect(() => new ColumnMetadata('postgres', 'Bird', { ...numeric, precision: 1001 }, 'value')).toThrow('precision');
});
