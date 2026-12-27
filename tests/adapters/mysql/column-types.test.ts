import { expect, test } from 'bun:test';
import { ColumnMetadata } from '../../../src/metadata/column-metadata';

test('checks MySQL bit lengths and decimal limits', () => {
  const column = { propertyName: 'value', reflectedType: Number };
  const bit = { ...column, type: 'bit', length: 64 } as const;
  expect(new ColumnMetadata('mysql', 'Bird', bit, 'value').length).toBe(64);
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...bit, length: 65 }, 'value')).toThrow('length');

  const decimal = { ...column, type: 'decimal', precision: 65, scale: 30 } as const;
  expect(new ColumnMetadata('mysql', 'Bird', decimal, 'value').scale).toBe(30);
  expect(() => new ColumnMetadata('mysql', 'Bird', { ...decimal, scale: 31 }, 'value')).toThrow('scale');
});
