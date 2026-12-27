import 'reflect-metadata';
import { expect, expectTypeOf, test } from 'bun:test';
import { Column, PrimaryColumn } from '../../src/decorators';
import { declarationStorage } from '../../src/metadata/declarations';

test('records application-assigned keys alongside regular properties', () => {
  class Bird {
    @PrimaryColumn({ name: 'band_id' })
    bandId!: string;

    @Column()
    name!: string;
  }

  expect(declarationStorage.getColumns(Bird.prototype)).toEqual([
    { propertyName: 'bandId', name: 'band_id', reflectedType: String, primary: true },
    { propertyName: 'name', reflectedType: String },
  ]);

  // @ts-expect-error A primary key cannot be nullable.
  expectTypeOf(PrimaryColumn).toBeCallableWith({ nullable: true });
});
