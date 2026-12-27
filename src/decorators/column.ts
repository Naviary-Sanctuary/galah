import { type ColumnOptions, declarationStorage } from '../metadata/declarations';

export function Column(options: ColumnOptions = {}): PropertyDecorator {
  return (target, propertyName) => declarationStorage.addColumn(target, propertyName, options, false);
}
