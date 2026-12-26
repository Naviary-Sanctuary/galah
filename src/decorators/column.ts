import type {} from 'reflect-metadata';
import { declarationStorage } from '../metadata/declarations';

export function Column(): PropertyDecorator {
  return (target, propertyName) => {
    if (typeof target === 'function' || typeof propertyName !== 'string') {
      throw new TypeError('@Column() requires an instance property with a string key.');
    }

    const reflectedType = Reflect.getOwnMetadata('design:type', target, propertyName);

    declarationStorage.addColumn(target, {
      propertyName,
      reflectedType,
    });
  };
}
