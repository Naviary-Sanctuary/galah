import { mysqlColumnRules, type MysqlColumnTypeOptions, type MysqlColumnTypes } from './mysql/column-types';
import { postgresColumnRules, type PostgresColumnTypeOptions, type PostgresColumnTypes } from './postgres/column-types';

/** Native SQL type names recognized by Galah. Initialization checks support in the selected database. */
export type ColumnType = MysqlColumnTypes | PostgresColumnTypes;

// Duplicate union members prevent editors from resolving property docs for shared types such as varchar.
export type ColumnTypeOptions = (MysqlColumnTypeOptions | Exclude<PostgresColumnTypeOptions, MysqlColumnTypeOptions>) &
  ({ scale?: never } | { precision: number; scale: number });

export const columnRules = { mysql: mysqlColumnRules, postgres: postgresColumnRules };
/** Database adapter selected by `Galah.initialize` via the `type` option. */
export type DatabaseType = keyof typeof columnRules;
