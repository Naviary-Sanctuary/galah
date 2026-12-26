import type {} from 'reflect-metadata';
import { ColumnOptions, declarationStorage } from '../metadata/declarations';

export function Column(options: ColumnOptions = {}): PropertyDecorator {
  return (target, propertyName) => {
    if (typeof target === 'function' || typeof propertyName !== 'string') {
      throw new TypeError('@Column() requires an instance property with a string key.');
    }

    const reflectedType = Reflect.getOwnMetadata('design:type', target, propertyName);

    declarationStorage.addColumn(target, {
      ...options,
      propertyName,
      reflectedType,
    });
  };
}
