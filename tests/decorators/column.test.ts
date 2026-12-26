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
