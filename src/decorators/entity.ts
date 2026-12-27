import { declarationStorage } from '../metadata/declarations';
import type { EntityClass, EntityOptions } from '../metadata/entity-metadata';

export function Entity(options: EntityOptions = {}) {
  return (target: EntityClass) => declarationStorage.addEntity(target, options);
}
