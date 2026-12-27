import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { declarationStorage } from './declarations';
import type { EntityClass } from './entity-metadata';

export class EntityDiscovery {
  static async discover(entries: readonly (EntityClass | string)[]): Promise<EntityClass[]> {
    const sources = entries.flatMap((entry, index): (EntityClass | string)[] => {
      if (typeof entry !== 'string') {
        if (!declarationStorage.isEntity(entry)) {
          throw new TypeError(`entities[${index}] must be a class decorated with @Entity() or a glob pattern.`);
        }
        return [entry];
      }

      if (!entry.trim()) throw new TypeError(`entities[${index}] must be a non-empty glob pattern.`);
      return globSync(entry, { withFileTypes: true })
        .filter((file) => file.isFile() && /\.[cm]?[jt]s$/.test(file.name) && !/\.d\.[cm]?ts$/.test(file.name))
        .map((file) => resolve(file.parentPath, file.name))
        .sort();
    });

    const classes = await Promise.all(
      [...new Set(sources)].map(async (source) => {
        if (typeof source !== 'string') return [source];

        const exports: Record<string, unknown> = await import(pathToFileURL(source).href);
        const candidates = Object.values(exports);
        // A CommonJS module can expose named exports only through its default object.
        if (exports.default !== null && typeof exports.default === 'object') {
          candidates.push(...Object.values(exports.default));
        }
        return candidates.filter((value) => declarationStorage.isEntity(value));
      }),
    );

    const entities = [...new Set(classes.flat())];
    if (!entities.length) throw new TypeError('No classes decorated with @Entity() were found.');
    return entities;
  }
}
