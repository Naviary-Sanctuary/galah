import type { ColumnType } from '../../adapters/column-type';

export interface ColumnOptions {
  readonly name?: string;
  readonly type?: ColumnType;
  readonly nullable?: boolean;
}

export interface ColumnDeclaration extends ColumnOptions {
  readonly propertyName: string;
  readonly reflectedType: unknown;
}
