import { type ColumnOptions, declarationStorage } from '../metadata/declarations';

/**
 * Maps an instance property to a column. Columns default to `NOT NULL`.
 * Galah infers the database type from decorator metadata when possible.
 * Specify `type` for ambiguous properties or type-specific options such as `length`.
 *
 * @example
 * ```ts
 * @Column()
 * hatchedAt!: Date;
 *
 * @Column({ name: 'display_name', type: 'varchar', length: 80, nullable: true })
 * displayName!: string | null;
 * ```
 */
export function Column(options: ColumnOptions = {}): PropertyDecorator {
  return (target, propertyName) => declarationStorage.addColumn(target, propertyName, options, false);
}
