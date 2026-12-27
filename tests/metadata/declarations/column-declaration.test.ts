import { expectTypeOf, test } from 'bun:test';
import { Column } from '../../../src/decorators/column';
import type { ColumnDeclaration, ColumnOptions } from '../../../src/metadata/declarations/column-declaration';

test('narrows column options by native type', () => {
  expectTypeOf(Column).toBeCallableWith();
  expectTypeOf(Column).toBeCallableWith({ name: 'display_name', nullable: true });
  expectTypeOf(Column).toBeCallableWith({ type: 'varchar', length: 80 });
  expectTypeOf(Column).toBeCallableWith({ type: 'integer', unsigned: true });
  expectTypeOf(Column).toBeCallableWith({ type: 'decimal', precision: 8, scale: 2 });
  expectTypeOf(Column).toBeCallableWith({ type: 'timestamp', precision: 6 });

  // @ts-expect-error Native options need an explicit type.
  expectTypeOf(Column).toBeCallableWith({ length: 80 });
  // @ts-expect-error A common option does not select a native type.
  expectTypeOf(Column).toBeCallableWith({ name: 'age', unsigned: true });
  // @ts-expect-error Date columns have no length.
  expectTypeOf(Column).toBeCallableWith({ type: 'date', length: 80 });
  // @ts-expect-error Floating-point values do not accept a decimal scale.
  expectTypeOf(Column).toBeCallableWith({ type: 'float', scale: 2 });
  // @ts-expect-error A decimal scale requires an explicit precision.
  expectTypeOf(Column).toBeCallableWith({ type: 'decimal', scale: 2 });
  // @ts-expect-error MySQL supports at most six fractional second digits.
  expectTypeOf(Column).toBeCallableWith({ type: 'datetime', precision: 7 });
  // @ts-expect-error Unsupported database type.
  expectTypeOf(Column).toBeCallableWith({ type: 'varchra' });

  const mismatched = { type: 'varchar', unsigned: true } as const;
  // @ts-expect-error Invalid combinations are rejected even when stored in a variable.
  expectTypeOf(Column).toBeCallableWith(mismatched);
});

test('keeps internal declaration metadata out of the decorator options', () => {
  expectTypeOf<ColumnDeclaration['reflectedType']>().toBeUnknown();
  expectTypeOf<ColumnDeclaration['primary']>().toEqualTypeOf<true | undefined>();
  expectTypeOf<ColumnOptions>().not.toHaveProperty('primary');
});

test('supports database-specific scalar types without widening the type names', () => {
  expectTypeOf(Column).toBeCallableWith({ type: 'timestamptz', precision: 3 });
  expectTypeOf(Column).toBeCallableWith({ type: 'jsonb' });
  expectTypeOf(Column).toBeCallableWith({ type: 'uuid' });
  expectTypeOf(Column).toBeCallableWith({ type: 'character varying', length: 30 });
  expectTypeOf(Column).toBeCallableWith({ type: 'mediumtext' });
  expectTypeOf(Column).toBeCallableWith({ type: 'tinyint', unsigned: true });

  const typo = { type: 'timestamptzz', precision: 3 } as const;
  // @ts-expect-error Unknown type names stay invalid in variables.
  expectTypeOf(Column).toBeCallableWith(typo);
  // @ts-expect-error Fractional second precision is bounded for PostgreSQL as well.
  expectTypeOf(Column).toBeCallableWith({ type: 'timestamptz', precision: 7 });
  // @ts-expect-error PostgreSQL-only integer aliases never support unsigned.
  expectTypeOf(Column).toBeCallableWith({ type: 'int4', unsigned: true });
  // @ts-expect-error UUID has a fixed size.
  expectTypeOf(Column).toBeCallableWith({ type: 'uuid', length: 36 });
});
