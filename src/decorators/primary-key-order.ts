import { declarationStorage } from '../metadata/declarations';

export function PrimaryKeyOrder<Key extends string>(...properties: [Key, ...Key[]]) {
  return (target: { readonly prototype: Record<Key, unknown> }) =>
    declarationStorage.setPrimaryKeyOrder(target, properties);
}
