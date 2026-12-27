export const postgresLengthTypes = [
  'char',
  'character',
  'varchar',
  'character varying',
  'bit',
  'bit varying',
  'varbit',
] as const;
export const postgresDecimalTypes = ['decimal', 'numeric'] as const;
export const postgresTemporalTypes = [
  'time',
  'timetz',
  'time with time zone',
  'time without time zone',
  'timestamp',
  'timestamptz',
  'timestamp with time zone',
  'timestamp without time zone',
  'interval',
] as const;

export const postgresColumnTypes = [
  ...postgresLengthTypes,
  ...postgresDecimalTypes,
  ...postgresTemporalTypes,
  'smallint',
  'int2',
  'int',
  'integer',
  'int4',
  'bigint',
  'int8',
  'real',
  'float4',
  'float',
  'double precision',
  'float8',
  'money',
  'boolean',
  'bool',
  'date',
  'text',
  'bytea',
  'uuid',
  'json',
  'jsonb',
  'xml',
  'inet',
  'cidr',
  'macaddr',
  'macaddr8',
] as const;

export type PostgresColumnTypes = (typeof postgresColumnTypes)[number];

export type PostgresColumnTypeOptions = {
  [Type in PostgresColumnTypes]: {
    type: Type;
    length?: Type extends (typeof postgresLengthTypes)[number] ? number : never;
    unsigned?: never;
    precision?: Type extends (typeof postgresDecimalTypes)[number]
      ? number
      : Type extends (typeof postgresTemporalTypes)[number]
        ? 0 | 1 | 2 | 3 | 4 | 5 | 6
        : never;
    scale?: Type extends (typeof postgresDecimalTypes)[number] ? number : never;
  };
}[PostgresColumnTypes];

export const postgresColumnRules = {
  types: postgresColumnTypes,
  caseSensitiveColumns: true,
  unsignedTypes: [],
  decimalTypes: postgresDecimalTypes,
  temporalTypes: postgresTemporalTypes,
  dateType: 'timestamptz',
  maxPrecision: 1000,
  maxScale: 1000,
  maxLength: new Map(postgresLengthTypes.map((type) => [type, type.includes('bit') ? 83886080 : 10485760])),
} as const;
