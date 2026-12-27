import type { MysqlColumnTypeOptions, MysqlColumnTypes } from './mysql/column-types';
import type { PostgresColumnTypeOptions, PostgresColumnTypes } from './postgres/column-types';

export type ColumnType = MysqlColumnTypes | PostgresColumnTypes;
export type ColumnTypeOptions = MysqlColumnTypeOptions | PostgresColumnTypeOptions;
