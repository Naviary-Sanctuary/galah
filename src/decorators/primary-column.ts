import { type ColumnOptions, declarationStorage } from '../metadata/declarations';

export type PrimaryColumnOptions = ColumnOptions & { readonly nullable?: false };

export function PrimaryColumn(options: PrimaryColumnOptions = {}): PropertyDecorator {
  return (target, propertyName) => declarationStorage.addColumn(target, propertyName, options, true);
}
