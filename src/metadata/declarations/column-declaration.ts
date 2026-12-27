import type { ColumnTypeOptions } from '../../adapters/column-type';

interface InferredColumnOptions {
  type?: never;
  length?: never;
  unsigned?: never;
  precision?: never;
  scale?: never;
}

export type ColumnOptions = Readonly<
  (InferredColumnOptions | ColumnTypeOptions) & { name?: string; nullable?: boolean }
>;

export type ColumnDeclaration = ColumnOptions & {
  readonly propertyName: string;
  readonly reflectedType: unknown;
  readonly primary?: true;
};
