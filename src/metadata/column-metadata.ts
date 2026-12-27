import { columnRules, type ColumnType, type DatabaseType } from '../adapters/column-type';
import type { ColumnDeclaration } from './declarations';

export class ColumnMetadata {
  readonly propertyName: string;
  readonly name: string;
  readonly type: ColumnType;
  readonly nullable: boolean;
  readonly primary: boolean;
  readonly length?: number;
  readonly precision?: number;
  readonly scale?: number;
  readonly unsigned?: boolean;

  constructor(database: DatabaseType, entityName: string, column: ColumnDeclaration, name: string) {
    const rules = columnRules[database];
    const field = `${entityName}.${column.propertyName}`;
    if (typeof name !== 'string' || !name.trim() || name.includes('\0')) {
      throw new TypeError(`Invalid column name for ${field}.`);
    }
    if (column.nullable !== undefined && typeof column.nullable !== 'boolean') {
      throw new TypeError(`Expected a boolean for ${field}.nullable.`);
    }
    this.propertyName = column.propertyName;
    this.name = name;
    this.nullable = column.nullable ?? false;
    this.primary = column.primary === true;
    if (this.primary && this.nullable) throw new TypeError(`Primary column ${field} cannot be nullable.`);

    const { type, length, precision, scale, unsigned, reflectedType } = column;
    if (type === undefined) {
      if (length !== undefined || precision !== undefined || scale !== undefined || unsigned !== undefined) {
        throw new TypeError(`Specify an explicit type for the column options on ${field}.`);
      }
      if (reflectedType === String) this.type = 'varchar';
      else if (reflectedType === Number) this.type = 'integer';
      else if (reflectedType === Boolean) this.type = 'boolean';
      else if (reflectedType === Date) {
        this.type = rules.dateType;
        this.precision = 3;
      } else {
        throw new TypeError(`Cannot infer a database type for ${field}. Specify @Column({ type: ... }).`);
      }
    } else {
      if (!rules.types.some((supported) => supported === type)) {
        throw new TypeError(`Unsupported ${database} type for ${field}: ${String(type)}.`);
      }
      this.type = type;
    }

    if (length !== undefined) {
      const limits: ReadonlyMap<string, number> = rules.maxLength;
      const maximum = limits.get(this.type);
      if (maximum === undefined || !Number.isInteger(length) || length < 1 || length > maximum) {
        throw new RangeError(`Invalid length for ${field} (${this.type}).`);
      }
      this.length = length;
    } else if (this.type === 'varchar') {
      this.length = 255;
    }
    if (unsigned !== undefined) {
      if (typeof unsigned !== 'boolean' || !rules.unsignedTypes.some((supported) => supported === type)) {
        throw new TypeError(`Invalid unsigned option for ${field} (${database}).`);
      }
      this.unsigned = unsigned;
    }
    if (precision !== undefined || scale !== undefined) {
      const temporal = rules.temporalTypes.some((supported) => supported === type);
      const decimal = rules.decimalTypes.some((supported) => supported === type);
      if (
        (!temporal && !decimal) ||
        precision === undefined ||
        !Number.isInteger(precision) ||
        precision < (temporal ? 0 : 1) ||
        precision > (temporal ? 6 : rules.maxPrecision)
      ) {
        throw new RangeError(`Invalid or missing precision for ${field} (${this.type}).`);
      }
      this.precision = precision;
      if (scale !== undefined) {
        if (!decimal || !Number.isInteger(scale) || scale < 0 || scale > Math.min(precision, rules.maxScale)) {
          throw new RangeError(`Invalid scale for ${field} (${this.type}).`);
        }
        this.scale = scale;
      }
    }
    Object.freeze(this);
  }
}
