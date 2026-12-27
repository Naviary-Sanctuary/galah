import 'reflect-metadata';
import { test, expect } from 'bun:test';
import { Column } from '../../src/decorators';
import { declarationStorage } from '../../src/metadata/declarations';

test('records only decorated properties in declaration order', () => {
  class Bird {
    @Column()
    name!: string;

    nickname!: string;

    @Column()
    age!: number;
  }

  expect(declarationStorage.getColumns(Bird.prototype)).toEqual([
    { propertyName: 'name', reflectedType: String },
    { propertyName: 'age', reflectedType: Number },
  ]);
});

test('rejects invalid decorator targets and forged primary keys', () => {
  class Bird {}
  expect(() => Column()(Bird, 'name')).toThrow(TypeError);
  expect(() => Column()(Bird.prototype, Symbol('name'))).toThrow(TypeError);
  // @ts-expect-error Simulate a JavaScript caller bypassing the decorator option type.
  expect(() => Column({ primary: true })(Bird.prototype, 'id')).toThrow(TypeError);
  expect(declarationStorage.getColumns(Bird.prototype)).toEqual([]);
});
