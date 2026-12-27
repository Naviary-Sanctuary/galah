import { declarationStorage } from '../metadata/declarations';

/**
 * Sets the order of a composite primary key while preserving column declaration order.
 * Pass each primary property name exactly once, even when the database column has a different name.
 *
 * @example
 * ```ts
 * @Entity()
 * @PrimaryKeyOrder('sanctuaryId', 'ringNumber')
 * class Bird {
 *   @PrimaryColumn({ name: 'ring_number' }) ringNumber!: string;
 *   @PrimaryColumn() sanctuaryId!: number;
 * }
 * ```
 */
export function PrimaryKeyOrder<Key extends string>(...properties: [Key, ...Key[]]) {
  return (target: { readonly prototype: Record<Key, unknown> }) =>
    declarationStorage.setPrimaryKeyOrder(target, properties);
}
