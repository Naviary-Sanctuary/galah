import { declarationStorage } from '../metadata/declarations';
import type { EntityClass, EntityOptions } from '../metadata/entity-metadata';

/**
 * Maps a domain class to a table. Galah reads its declarations without calling its constructor.
 * Include the class in `entities` or export it from a module matched by a glob.
 *
 * @example
 * ```ts
 * @Entity({ name: 'birds' })
 * class Bird {
 *   @PrimaryColumn() id!: number;
 * }
 * ```
 */
export function Entity(options: EntityOptions = {}) {
  return (target: EntityClass) => declarationStorage.addEntity(target, options);
}
