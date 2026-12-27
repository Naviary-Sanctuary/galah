import { expect, test } from 'bun:test';
import { ConnectionPool } from '../../src/adapters/connection-pool';

test('rejects malformed and mismatched URLs without including credentials in the error', async () => {
  await expect(ConnectionPool.open('mysql', 'invalid')).rejects.toThrow(/^Expected a valid database URL\.$/);
  await expect(ConnectionPool.open('mysql', 'postgres://user:secret@localhost/galah')).rejects.toThrow(
    /^Expected a mysql database URL\.$/,
  );
  await expect(ConnectionPool.open('postgres', 'mysql://localhost/galah')).rejects.toThrow('postgres database URL');
  await expect(ConnectionPool.open('postgres', 'postgres:///galah')).rejects.toThrow('postgres database URL');
});
