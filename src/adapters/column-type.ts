import { mysqlColumnRules, type MysqlColumnTypeOptions, type MysqlColumnTypes } from './mysql/column-types';
import { postgresColumnRules, type PostgresColumnTypeOptions, type PostgresColumnTypes } from './postgres/column-types';

export type ColumnType = MysqlColumnTypes | PostgresColumnTypes;
export type ColumnTypeOptions = (MysqlColumnTypeOptions | PostgresColumnTypeOptions) &
  ({ scale?: never } | { precision: number; scale: number });

export const columnRules = { mysql: mysqlColumnRules, postgres: postgresColumnRules };
export type DatabaseType = keyof typeof columnRules;
