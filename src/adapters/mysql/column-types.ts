export const mysqlLengthTypes = ['char', 'varchar', 'binary', 'varbinary', 'bit'] as const;
export const mysqlIntegerTypes = ['tinyint', 'smallint', 'mediumint', 'int', 'integer', 'bigint'] as const;
export const mysqlDecimalTypes = ['decimal', 'numeric', 'dec', 'fixed'] as const;
export const mysqlTemporalTypes = ['time', 'datetime', 'timestamp'] as const;

export const mysqlColumnTypes = [
  ...mysqlLengthTypes,
  ...mysqlIntegerTypes,
  ...mysqlDecimalTypes,
  ...mysqlTemporalTypes,
  'float',
  'double',
  'double precision',
  'real',
  'boolean',
  'bool',
  'date',
  'year',
  'tinytext',
  'text',
  'mediumtext',
  'longtext',
  'tinyblob',
  'blob',
  'mediumblob',
  'longblob',
  'json',
] as const;

export type MysqlColumnTypes = (typeof mysqlColumnTypes)[number];

export type MysqlColumnTypeOptions = {
  [Type in MysqlColumnTypes]: {
    /** Native SQL type. Omit to infer it from the property's runtime decorator metadata. */
    type: Type;
    /** Size in characters, bytes, or bits. Defaults to 255 for `varchar`. */
    length?: Type extends (typeof mysqlLengthTypes)[number] ? number : never;
    /** Use the unsigned range for a MySQL integer, e.g. `{ type: 'int', unsigned: true }`. */
    unsigned?: Type extends (typeof mysqlIntegerTypes)[number] ? boolean : never;
    /** Total decimal digits or fractional second digits (0–6) for time values. */
    precision?: Type extends (typeof mysqlDecimalTypes)[number]
      ? number
      : Type extends (typeof mysqlTemporalTypes)[number]
        ? 0 | 1 | 2 | 3 | 4 | 5 | 6
        : never;
    /** Fractional decimal digits. Requires `precision` and cannot exceed it. */
    scale?: Type extends (typeof mysqlDecimalTypes)[number] ? number : never;
  };
}[MysqlColumnTypes];

export const mysqlColumnRules = {
  types: mysqlColumnTypes,
  caseSensitiveColumns: false,
  unsignedTypes: mysqlIntegerTypes,
  decimalTypes: mysqlDecimalTypes,
  temporalTypes: mysqlTemporalTypes,
  dateType: 'datetime',
  maxPrecision: 65,
  maxScale: 30,
  maxLength: new Map([
    ['char', 255],
    ['varchar', 65535],
    ['binary', 255],
    ['varbinary', 65535],
    ['bit', 64],
  ]),
} as const;
