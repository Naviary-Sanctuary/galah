export const mysqlColumnTypes = ['varchar', 'text', 'mediumtext', 'integer', 'float', 'boolean', 'date'] as const; // TODO:

export type MysqlColumnTypes = (typeof mysqlColumnTypes)[number];
