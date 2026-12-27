import 'reflect-metadata';
import { expect, expectTypeOf, test } from 'bun:test';
import { Entity, Galah, type GalahOptions, PrimaryColumn } from '../src/index';

@Entity({ name: 'birds' })
class Bird {
  @PrimaryColumn() id!: number;
}

test('validates configuration and mappings before attempting to connect', async () => {
  @Entity({ name: 'birds' })
  class Parrot extends Bird {}

  const options = { type: 'mysql', url: 'invalid', entities: [Bird] } satisfies GalahOptions;
  await expect(Galah.initialize({ ...options, entities: [Bird, Parrot] })).rejects.toThrow('Duplicate table "birds"');
  await expect(Galah.initialize({ ...options, entities: [Bird, Bird] })).rejects.toThrow('valid database URL');
  // @ts-expect-error Invalid adapter names are also rejected at runtime.
  await expect(Galah.initialize({ ...options, type: 'myslq' })).rejects.toThrow('database type');
  // @ts-expect-error Registration accepts an array of classes and glob patterns.
  await expect(Galah.initialize({ ...options, entities: Bird })).rejects.toThrow('array of entities');
  // @ts-expect-error Instances cannot be used as entity classes.
  await expect(Galah.initialize({ ...options, entities: [new Bird()] })).rejects.toThrow('entities[0]');
});

test('retains the registered class type unless discovery is dynamic', () => {
  expectTypeOf(Galah.initialize<typeof Bird>).returns.toEqualTypeOf<Promise<Galah<typeof Bird>>>();
  expectTypeOf(Galah.initialize<typeof Bird | string>).returns.toEqualTypeOf<Promise<Galah>>();
});
