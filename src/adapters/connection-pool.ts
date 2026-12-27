import type { DatabaseType } from './column-type';

export class ConnectionPool {
  private closing?: Promise<void>;

  private constructor(private readonly pool: { end(): Promise<void> }) {}

  static async open(database: DatabaseType, url: string): Promise<ConnectionPool> {
    if (typeof url !== 'string' || !URL.canParse(url)) throw new TypeError('Expected a valid database URL.');
    const { protocol, hostname, searchParams } = new URL(url);
    const protocols = database === 'mysql' ? ['mysql:'] : ['postgres:', 'postgresql:'];
    if (!hostname || !protocols.includes(protocol)) throw new TypeError(`Expected a ${database} database URL.`);

    let pool: { end(): Promise<void> } | undefined;
    try {
      if (typeof Bun !== 'undefined') {
        const sql = new Bun.SQL(url);
        pool = sql;
        await sql`SELECT 1`;
      } else if (database === 'mysql') {
        const { default: mysqlClient } = await import('mysql2/promise');
        const mysql = mysqlClient.createPool({
          uri: url,
          timezone: 'Z',
          ...(searchParams.get('ssl') === 'true' && { ssl: { verifyIdentity: true } }),
        });
        pool = mysql;
        await mysql.query('SELECT 1');
      } else {
        const { default: postgresClient } = await import('pg');
        const postgres = new postgresClient.Pool({ connectionString: url });
        pool = postgres;
        // pg removes failed idle clients but emits an unhandled error without a listener.
        postgres.on('error', () => process.emitWarning('Galah lost an idle PostgreSQL connection.'));
        await postgres.query('SELECT 1');
      }
      return new ConnectionPool(pool);
    } catch (error) {
      await pool?.end();
      throw error;
    }
  }

  close(): Promise<void> {
    return (this.closing ??= this.pool.end());
  }
}
