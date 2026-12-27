import { type ColumnOptions, declarationStorage } from '../metadata/declarations';

/** Column options for a primary key. Primary columns always reject SQL `NULL`. */
export type PrimaryColumnOptions = ColumnOptions & { readonly nullable?: false };

/**
 * Marks a property as part of the primary key. The application supplies its value.
 * Multiple primary columns form a composite key in declaration order by default.
 *
 * @example
 * ```ts
 * @PrimaryColumn({ name: 'ring_number' })
 * readonly ringNumber!: string;
 * ```
 */
export function PrimaryColumn(options: PrimaryColumnOptions = {}): PropertyDecorator {
  return (target, propertyName) => declarationStorage.addColumn(target, propertyName, options, true);
}
