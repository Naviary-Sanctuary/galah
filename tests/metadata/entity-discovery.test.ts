import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Entity } from '../../src/decorators';
import { EntityDiscovery } from '../../src/metadata/entity-discovery';

test('preserves registration order and deduplicates by class identity', async () => {
  @Entity()
  class Bird {
    constructor(readonly name: string) {}
  }

  @Entity()
  class Cage {}

  expect(await EntityDiscovery.discover([Cage, Bird, Cage])).toEqual([Cage, Bird]);
});

test('discovers ESM and CommonJS entities across overlapping globs and explicit registrations', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'galah discovery-'));
  const decorators = require.resolve('../../src/decorators');
  try {
    writeFileSync(
      join(directory, 'bird.mjs'),
      `import { Entity } from ${JSON.stringify(pathToFileURL(decorators).href)};
       export default class Bird {}
       export class Nest {}
       export class Unmapped {}
       Entity()(Bird);
       Entity()(Nest);`,
    );
    writeFileSync(
      join(directory, 'cage.cjs'),
      `const { Entity } = require(${JSON.stringify(decorators)});
       class Cage {}
       Entity()(Cage);
       module.exports = { Cage };`,
    );
    writeFileSync(join(directory, 'bird.d.ts'), 'declare class Bird {}');
    writeFileSync(join(directory, 'readme.md'), 'This file must not be imported.');

    const pattern = join(directory, '*');
    const entities = await EntityDiscovery.discover([pattern]);
    expect(entities.map((entity) => entity.name).sort()).toEqual(['Bird', 'Cage', 'Nest']);
    const [cage] = await EntityDiscovery.discover([join(directory, 'cage.cjs')]);
    const repeated = await EntityDiscovery.discover([cage, pattern, join(directory, '*.mjs')]);
    expect(repeated).toEqual([cage, ...entities.filter((entity) => entity !== cage)]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects invalid direct registrations and discovery with no entities', async () => {
  class Unmapped {}

  await expect(EntityDiscovery.discover([Unmapped])).rejects.toThrow('@Entity()');
  await expect(EntityDiscovery.discover([' '])).rejects.toThrow('non-empty');
  await expect(EntityDiscovery.discover([])).rejects.toThrow('No classes');
  await expect(EntityDiscovery.discover(['missing/*.ts'])).rejects.toThrow('No classes');
});
