import type { ColumnTypeOptions } from '../../adapters/column-type';

interface InferredColumnOptions {
  /** Native SQL type. Omit to infer it from the property's runtime decorator metadata. */
  type?: never;
  length?: never;
  unsigned?: never;
  precision?: never;
  scale?: never;
}

/**
 * Mapping options for `@Column()`. Set a native `type` to enable its supported options.
 * For example, `{ type: 'decimal', precision: 8, scale: 2 }` allows six integer digits and two fractional digits.
 */
export type ColumnOptions = Readonly<InferredColumnOptions | ColumnTypeOptions> & {
  /** Explicit database column name. Overrides the naming strategy and property name. */
  readonly name?: string;
  /** Allow SQL `NULL`. Defaults to `false`, even for an optional TypeScript property. */
  readonly nullable?: boolean;
} & ({ readonly scale?: never } | { readonly precision: number; readonly scale: number });

export type ColumnDeclaration = ColumnOptions & {
  readonly propertyName: string;
  readonly reflectedType: unknown;
  readonly primary?: true;
};
