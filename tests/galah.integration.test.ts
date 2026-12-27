import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Column, Entity, Galah, PrimaryColumn, PrimaryKeyOrder } from '../src/index';

type CalendarDate = string;
const CalendarDate = String;

@Entity({ name: 'sanctuary_birds' })
@PrimaryKeyOrder('sanctuaryId', 'ringNumber')
class Bird {
  @PrimaryColumn()
  ringNumber!: string;

  @PrimaryColumn()
  sanctuaryId!: number;

  @Column({ name: 'display_name', type: 'varchar', nullable: true })
  displayName!: string | null;

  @Column()
  hatchedAt!: Date;

  @Column()
  ringLabel!: CalendarDate;

  @Column({ type: 'date' })
  registeredOn!: CalendarDate;

  constructor(_ringNumber: string) {
    assert.fail('Metadata discovery must not construct a Bird.');
  }
}

const databases = [
  { type: 'mysql', url: process.env.GALAH_TEST_MYSQL_URL ?? '', dateType: 'datetime' },
  { type: 'postgres', url: process.env.GALAH_TEST_POSTGRES_URL ?? '', dateType: 'timestamptz' },
] as const;

@Entity()
class Cage {
  @PrimaryColumn() id!: number;
}

databases.forEach(({ type, url, dateType }) => {
  test(`${type} initializes domain metadata and closes idempotently`, { skip: !url }, async () => {
    const orm = await Galah.initialize({ type, url, entities: [Bird] });
    try {
      assert.equal(JSON.stringify(orm), '{}');
      const metadata = orm.getMetadata(Bird);
      assert.equal(metadata.tableName, 'sanctuary_birds');
      assert.deepEqual(
        metadata.columns.map((column) => column.propertyName),
        ['ringNumber', 'sanctuaryId', 'displayName', 'hatchedAt', 'ringLabel', 'registeredOn'],
      );
      const [ring, sanctuary, name, hatchedAt, ringLabel, registeredOn] = metadata.columns;
      assert.equal(metadata.primaryColumns.length, 2);
      assert.equal(metadata.primaryColumns[0], sanctuary);
      assert.equal(metadata.primaryColumns[1], ring);
      assert.equal(name.name, 'display_name');
      assert.equal(name.nullable, true);
      assert.equal(hatchedAt.type, dateType);
      assert.equal(hatchedAt.precision, 3);
      assert.equal(hatchedAt.nullable, false);
      assert.equal(ringLabel.type, 'varchar');
      assert.equal(registeredOn.type, 'date');
      // @ts-expect-error Only Bird was registered in this instance.
      assert.throws(() => orm.getMetadata(Cage), /Cage is not registered/);
    } finally {
      await Promise.all([orm.close(), orm.close()]);
    }
    await orm.close();
  });
});
