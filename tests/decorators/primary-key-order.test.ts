import { expect, test } from 'bun:test';
import { PrimaryKeyOrder } from '../../src/decorators';
import { declarationStorage } from '../../src/metadata/declarations';

test('preserves the explicit property order', () => {
  @PrimaryKeyOrder('aviaryId', 'band')
  class Bird {
    band!: string;
    aviaryId!: number;
  }

  expect(declarationStorage.getPrimaryKeyOrder(Bird)).toEqual(['aviaryId', 'band']);
  expect(() => PrimaryKeyOrder('band')(Bird)).toThrow('Duplicate @PrimaryKeyOrder');

  // @ts-expect-error Unknown property names must fail before initialization.
  const wrongOrder: (target: typeof Bird) => void = PrimaryKeyOrder('unknown');
  expect(typeof wrongOrder).toBe('function');
});
