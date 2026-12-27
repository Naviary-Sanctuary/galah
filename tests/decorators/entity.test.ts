import { expect, test } from 'bun:test';
import { Entity } from '../../src/decorators';
import { declarationStorage } from '../../src/metadata/declarations';

test('registers a domain class without calling its private constructor', () => {
  @Entity({ name: 'aviary_birds' })
  class Bird {
    private constructor(readonly band: string) {
      throw new Error('No instance should be created during registration.');
    }
  }

  expect(declarationStorage.getEntity(Bird)).toEqual({ name: 'aviary_birds' });
  expect(() => Entity()(Bird)).toThrow('Duplicate @Entity');
});

test('does not implicitly register derived classes', () => {
  @Entity()
  class Bird {}
  class Cockatiel extends Bird {}

  expect(declarationStorage.isEntity(Cockatiel)).toBe(false);
});
