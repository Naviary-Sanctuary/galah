# Galah 설계

[English](design.md) · **한국어**

[README의 사용 예시](../README.ko.md)에서 정의한 `Bird`와 `Cage`를 기준으로 설계 중인 공개 API의 동작과 구현 시 지켜야 할 규칙을 설명합니다. 현재 진행 상황은 [변경 이력](../CHANGELOG.ko.md)에서 확인할 수 있습니다.

## 설계 기준

| 참고한 설계                                                                                                                                | Galah의 선택과 이유                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| [TypeORM의 QueryBuilder](https://typeorm.io/docs/query-builder/select-query-builder/)와 [SQL Tag](https://typeorm.io/docs/guides/sql-tag/) | 데코레이터와 메서드 체이닝을 사용합니다. 필드 경로에는 타입 검사를 적용하고 직접 작성하는 SQL은 분리합니다. |
| [MikroORM의 Identity Map](https://mikro-orm.io/docs/identity-map)과 [트랜잭션 전파](https://mikro-orm.io/docs/transactions)                | 요청마다 객체의 동일성을 보장합니다. 저장 시점은 호출자가 `save`로 지정합니다.                              |
| [Prisma의 선택 필드 타입](https://www.prisma.io/docs/orm/v7/prisma-client/type-safety)                                                     | 선택한 필드만 반환 타입에 노출합니다. 부분 조회 결과로 관리 중인 엔티티를 덮어쓰지 않습니다.                |

공개 API와 예제는 `entityManager`, `queryBuilder`, `repository`, `transactionContext`처럼 이름을 풀어 씁니다. SQL, ORM, UUID처럼 널리 쓰이는 약어는 유지합니다.

프로젝트 문서는 영어판(`name.md`)과 한국어판(`name.ko.md`)을 함께 작성하고 수정합니다. 각 파일 상단에는 언어 전환 링크를 두고, 본문에서는 같은 언어의 문서로 연결합니다. GitHub 이슈와 Pull Request 양식은 영어로만 관리합니다.

## 엔티티와 매핑

### 등록과 이름

- `Galah.initialize(configuration)`에서 명시한 클래스와 glob 패턴을 함께 읽습니다. 같은 클래스를 두 경로로 발견해도 한 번만 등록합니다.
- 테이블과 컬럼 이름은 명시적인 `name`이 우선입니다. 이름을 생략하면 설정한 Naming Strategy를 적용하고, 기본 전략은 클래스명과 프로퍼티명을 보존합니다.
- 초기화 시 엔티티를 생성하지 않고 매핑 중복, 타입 추론 실패, DB별 타입과 옵션, PK 누락과 순서를 검증합니다. 관계, 인덱스, 제약 조건은 해당 기능을 구현할 때 검증 대상에 추가합니다.
- `orm.getMetadata(Bird)`는 이 인스턴스에 등록된 클래스의 읽기 전용 매핑을 반환합니다. `tableName`은 실제 테이블명이고, `columns`는 선언 순서, `primaryColumns`는 PK 순서입니다. 각 컬럼에는 프로퍼티명(`propertyName`)과 DB 컬럼명(`name`)이 있습니다.
- 공개 쿼리 API는 엔티티 프로퍼티명을 받습니다. SQL을 생성할 때 실제 DB 이름으로 변환합니다.

### 타입과 기본값

`@Column({ type: 'float' })`처럼 `type`에 DB 네이티브 타입을 지정합니다. 이때 프로퍼티의 TypeScript 타입은 그대로 `number`입니다. `type`을 생략하면 초기화 시 어댑터가 프로퍼티의 `design:type`을 읽어 기본 타입을 결정합니다.

| 선언      | 기본 매핑                                            |
| --------- | ---------------------------------------------------- |
| `string`  | `varchar(255)`                                       |
| `number`  | `integer`                                            |
| `boolean` | `boolean`                                            |
| `Date`    | MySQL은 `DATETIME(3)`, PostgreSQL은 `timestamptz(3)` |

데코레이터는 사용자가 지정한 `type`과 런타임에서 읽은 타입을 따로 기록합니다. TypeScript는 알려진 네이티브 타입 이름의 오타를 검사합니다. 어댑터는 초기화 시 해당 DB가 지정한 타입을 지원하는지 검증하고, JavaScript와 DB 사이의 값 변환을 담당합니다. 예를 들어 `mediumtext`는 MySQL 등 해당 타입을 지원하는 DB에서만 사용할 수 있으며, 지원하지 않는 DB에서는 초기화에 실패합니다.

기본은 `NOT NULL`입니다. DB에서 NULL을 허용하려면 `nullable: true`를 지정합니다. TypeScript의 `?`만으로 스키마를 바꾸지 않습니다.

#### 컬럼 옵션

`name`, `nullable` 같은 공통 옵션만 사용하면 `type`을 생략할 수 있습니다. `length`, `precision`, `scale`, `unsigned` 같은 타입별 옵션을 사용하려면 해당 옵션을 지원하는 `type`을 명시해야 합니다. 이렇게 하면 데코레이터가 실행되기 전에 TypeScript가 옵션 조합을 검사할 수 있습니다.

| 선언                                                   | 결과                                            |
| ------------------------------------------------------ | ----------------------------------------------- |
| `@Column({ name: 'display_name' })`                    | 프로퍼티에서 DB 타입 추론                       |
| `@Column({ type: 'varchar', length: 80 })`             | `varchar(80)` 지정                              |
| `@Column({ type: 'decimal', precision: 8, scale: 2 })` | `decimal(8, 2)` 지정                            |
| `@Column({ type: 'integer', unsigned: true })`         | 부호 없는 정수를 지원하는 DB에서 해당 타입 지정 |
| `@Column({ length: 80 })`                              | `type`을 생략했으므로 타입 오류                 |
| `@Column({ type: 'date', length: 80 })`                | `date`가 `length`를 허용하지 않으므로 타입 오류 |

초기화 시 어댑터는 JavaScript에서 넘어온 입력까지 포함해 옵션 조합과 값의 범위를 검증합니다. 예를 들어 `decimal`에 `scale`을 지정하려면 `precision`도 필요하며, `scale`은 `precision`보다 클 수 없습니다.

#### 타입 별칭

```ts
export type CalendarDate = string;
export const CalendarDate = String;
```

```ts
import { CalendarDate } from './calendar-date';

@Entity()
class HatchRecord {
  @PrimaryColumn()
  id!: number;

  @Column()
  label!: CalendarDate;

  @Column({ type: 'date' })
  hatchedOn!: CalendarDate;
}
```

두 프로퍼티의 TypeScript 타입 별칭은 같습니다. `label`의 런타임 타입이 `String`이면 어댑터가 기본값인 `varchar(255)`로 매핑합니다. `hatchedOn`은 `type: 'date'`를 명시했으므로 SQL `date`로 매핑합니다.

Legacy Decorator가 기록한 `design:type`은 실행 도구에 따라 달라질 수 있습니다. Bun에서 순수 타입 별칭이 `Object`로 기록되는 경우에는 위처럼 동명 값을 일반 import로 가져오거나, 문자열 컬럼이라면 `@Column({ type: 'varchar' })`를 지정합니다. `import type`은 런타임 값을 제거합니다. 어댑터가 매핑을 결정할 수 없으면 초기화에 실패합니다.

### 기본키

- `@PrimaryColumn()`은 기본적으로 애플리케이션이 값을 할당합니다. 자동 증가처럼 DB가 제공하는 생성 방식은 명시적으로 선택합니다.
- 도메인 규칙으로 생성할 때는 추상 클래스 `PrimaryKeyGenerator`를 상속한 클래스를 지정합니다. 일반 함수를 Generator로 받지 않습니다.
- 할당한 키는 고정합니다. DB가 생성한 키는 저장 시 인스턴스에 반영하고 Identity Map에 등록합니다.
- 여러 `@PrimaryColumn()`의 선언 순서를 복합 PK 순서로 사용합니다. 클래스에 `@PrimaryKeyOrder('sanctuaryId', 'ringNumber')`를 선언해 순서를 바꿀 수 있습니다. 조회용 객체의 키 나열 순서는 무관합니다. Identity Map도 매핑에 정의된 순서로 키를 비교합니다.

## 실행 범위와 연결

Bun에서는 두 DB 모두 내장 SQL을 사용합니다. Node.js에서는 `type: 'mysql'`이면 `mysql2`를, `type: 'postgres'`이면 `pg`를 불러옵니다. 매핑 검증을 마친 뒤 Pool을 열고 `SELECT 1`로 연결을 확인합니다. DDL은 실행하지 않습니다. 연결 확인이 실패하면 Pool을 정리하고 오류를 전달합니다. `orm.close()`를 여러 번 호출해도 같은 종료 작업을 기다립니다.

| 범위                | 보유하는 상태                                                               |
| ------------------- | --------------------------------------------------------------------------- |
| `Galah` 인스턴스    | 설정, Metadata, DB 어댑터, Connection Pool                                  |
| 요청 또는 독립 작업 | `EntityManager`, Identity Map, Unit of Work, 변경 감지용 Snapshot           |
| 트랜잭션            | `TransactionContext`, 전용 Connection, 해당 작업의 EntityManager, 종료 상태 |

서버는 요청의 진입점에서 `orm.runInContext`를 호출합니다. 독립 스크립트에서는 `orm.createEntityManager()`로 직접 분리된 작업 범위를 만들 수 있습니다. 컨텍스트 없이 `orm.entityManager`로 전역 Identity Map을 사용하는 동작은 허용하지 않습니다.

요청이 시작될 때 트랜잭션을 열거나 Connection을 계속 점유하지 않습니다. 일반 쿼리는 Pool을 이용합니다. 한 트랜잭션의 모든 SQL은 같은 연결에서 실행합니다. `orm.close()`는 Galah가 소유한 Pool을 종료합니다.

## 조회와 타입

### 관리 인스턴스와 Projection

| 호출                                                  | 결과                          | 변경 추적                                         |
| ----------------------------------------------------- | ----------------------------- | ------------------------------------------------- |
| `find`, `findOneOrFail`, `getMany`에서 필드 선택 생략 | 엔티티 인스턴스               | 같은 범위에서 동일한 엔티티 타입과 PK는 같은 객체 |
| `relations` 또는 `leftJoinAndSelect`로 관계 전체 로딩 | 관계가 채워진 엔티티 인스턴스 | 완전히 로딩한 관계까지 추적                       |
| 명시적인 `select`                                     | 선택한 필드만 가진 일반 객체  | 없음                                              |
| Raw SQL                                               | DB 결과 행                    | 없음                                              |

```ts
const [bird] = await entityManager.find(Bird, {
  where: { id: 42 },
  select: { id: true, cage: { name: true } },
});

if (bird) {
  await entityManager.update(Bird, { id: bird.id }, { name: '보리' });
}
```

`bird.cage`의 타입은 이 예시에서 `{ name: string } | null`입니다. `Bird`와 부분 타입을 교차하면 선택하지 않은 필드와 메서드도 보이므로 선택 결과를 별도 타입으로 구성합니다. Projection은 `save` 대상이 아닙니다.

### 조건과 페이지네이션

```ts
const page = await entityManager.find(Bird, {
  where: { id: MoreThan(10) },
  order: { species: 'ASC' },
  cursor: { first: 20 },
});
```

- 조회 조건 객체의 프로퍼티는 AND, 조건 객체 배열은 OR입니다. `MoreThan`, `And` 등 타입이 지정된 연산자를 사용합니다.
- 조회 조건의 `undefined`는 해당 항목을 생략하고 `null`은 `IS NULL`로 변환합니다. 모든 항목이 생략된 단일 조건 객체는 전체 조회가 될 수 있습니다. OR에서는 빈 분기를 제거하고 유효한 분기가 없는 배열은 아무 행도 선택하지 않습니다.
- Offset은 `skip`과 `take`, Cursor는 `find`의 `cursor` 옵션을 사용합니다. 두 방식을 섞지 않습니다. Cursor 조회는 `items`와 다음 탐색에 필요한 커서 정보를 반환합니다. `first/after`로 앞으로, `last/before`로 뒤로 탐색합니다.
- 정렬 우선순위는 `order`에 선언한 순서입니다. 누락된 PK 컬럼을 매핑 순서대로 `ASC`로 덧붙여 동률을 해소합니다. Cursor에는 정렬값과 PK를 담고 탐색 방향 및 NULL 순서를 반영합니다.
- 다음 페이지의 유무는 한 행 더 읽어 판별합니다. 전체 `COUNT`는 실행하지 않습니다. Cursor에는 JavaScript `Date`로 변환할 때 사라질 수 있는 DB의 마이크로초 정밀도까지 보존합니다.

### QueryBuilder와 Raw SQL

`find`와 QueryBuilder는 조건, 정렬, 페이지네이션, 결과 매핑 규칙을 공유합니다. QueryBuilder의 타입은 루트 엔티티와 Join한 별칭을 누적합니다. 필드 경로에는 임의의 `string`을 허용하는 overload를 추가하지 않습니다.

```ts
const queryBuilder = entityManager.createQueryBuilder(Bird, 'bird');

queryBuilder.select('bird.species');
queryBuilder.leftJoin('bird.cage', 'cage').orderBy('cage.name', 'ASC');
```

| 검증 시점   | 거부해야 하는 예시                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------ |
| 컴파일      | `select('bird.specise')`, `leftJoin('bird.name', 'cage')`, Join 전 `orderBy('cage.name', 'ASC')` |
| 컴파일      | `where('bird.id', '=', '42')`, `select('bird.rename')`, `select('COUNT(*)')`                     |
| SQL 생성 전 | 클래스에는 존재하지만 데코레이터로 매핑하지 않은 필드, 잘못된 동적 입력                          |

`keyof`는 일반 프로퍼티의 데코레이터 유무를 표현하지 않습니다. 따라서 컴파일 단계에서 경로와 값 타입을 검사한 뒤 실제 Metadata로 다시 검증합니다. `GROUP BY`, `HAVING`, 집계, 서브쿼리, CTE에도 필드 경로 검증 원칙을 적용합니다. `getQuery()`와 `getQueryAndParameters()`로 생성된 SQL을 확인할 수 있습니다.

```ts
const rows = await entityManager.sql`
  SELECT species, COUNT(*) AS birdCount
  FROM Bird
  WHERE id > ${minimumId}
  GROUP BY species
`;
```

SQL 태그는 삽입한 값을 DB 매개변수로 바인딩합니다. 테이블명이나 컬럼명은 값으로 바인딩할 수 없습니다. 임의 SQL은 엔티티 경로, 결과 타입, 쓰기 조건을 검증하지 않으며 Hook과 Identity Map 동기화도 수행하지 않습니다. 결과 행의 기본 타입은 `Record<string, unknown>`입니다. 현재 트랜잭션의 Connection은 그대로 사용합니다.

## 관계와 로딩

관계 대상은 `@ManyToOne(() => Cage)`처럼 콜백으로 지정합니다. 배열의 `design:type`은 요소 타입을 보존하지 않으므로 다대다 관계에도 대상이 필요합니다.

```ts
// 아래는 관계 필드만 발췌한 예시입니다.
class Bird {
  @ManyToMany(() => Tag)
  tags!: Tag[];
}

class Tag {
  @ManyToMany(() => Bird, (bird) => bird.tags)
  birds!: Bird[];
}
```

- 기본 연결 테이블은 소유 측에서 생성합니다. 이름과 컬럼을 직접 지정할 때만 `@JoinTable`을 붙입니다. 연결 자체에 속성이 있으면 별도 엔티티로 모델링합니다.
- 기본 로딩 전략은 Balanced입니다. 단일 관계는 Join하고 컬렉션은 부모 키를 모아 별도 조회합니다. 명시적인 `leftJoin`과 `innerJoin`은 필터 및 정렬에 사용하고 `leftJoinAndSelect` 등은 관계도 채웁니다.
- 엔티티 반환 타입은 선언을 유지합니다. 런타임에서 미로딩은 `undefined`, 로딩한 단일 관계의 부재는 `null`, 빈 컬렉션은 `[]`입니다. 이 차이를 타입에 드러내려면 `cage?: Cage | null`처럼 선언합니다.
- Cascade의 기본값은 비활성입니다. `insert`와 `update`를 따로 허용합니다. 기존 엔티티 간 연결 변경과 연결된 엔티티 자체의 저장은 구분합니다. 양쪽에서 모순되는 연결을 지정하면 오류입니다.
- 컬렉션에서 사라진 항목은 전체 관계를 로딩한 Snapshot이 있을 때만 비교합니다. 필터로 일부만 읽은 결과나 미로딩 상태를 삭제 근거로 쓰지 않습니다. 다대다는 연결 행을 제거하고, 외래 키를 해제할 때는 nullable 여부와 `orphanRemoval` 설정을 따릅니다.
- DB 외래 키의 `onDelete`는 기본 `RESTRICT`이며 `CASCADE`와 `SET NULL`은 명시적으로 설정합니다. 필수 관계에 `SET NULL`을 지정하면 초기화에 실패합니다.

## 쓰기와 변경 추적

### save와 remove

Unit of Work는 관리 인스턴스의 Snapshot과 현재 값을 비교합니다. `save`는 호출한 시점에 대상의 SQL을 실행합니다. 다른 관리 인스턴스의 미저장 변경은 그대로 남겨 둡니다.

| 대상                            | 동작                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| 새로 만든 인스턴스              | 할당된 PK가 있어도 INSERT합니다. 이미 존재하는 키라면 충돌을 보고합니다.                        |
| 조회했거나 저장한 관리 인스턴스 | 변경된 컬럼만 UPDATE합니다. 변경이 없으면 SQL과 수정 시각 갱신을 생략합니다.                    |
| 인스턴스 배열                   | 하나의 원자적 작업으로 저장합니다.                                                              |
| 삭제한 관리 인스턴스            | Identity Map에서 제거합니다. 같은 객체를 다시 저장할 때 새 행으로 암묵적으로 전환하지 않습니다. |

조회 시 생성자를 우회해 복원하며 도메인 복원 팩터리를 지정할 수 있습니다. 생성 직후의 도메인 로직이 조회할 때마다 실행되는 일을 피합니다.

`@CreatedAtColumn`과 `@UpdatedAtColumn`은 DB 시간을 사용합니다. `@VersionColumn`을 사용하면 관리 인스턴스의 수정과 삭제에서 기존 버전을 검사합니다. 변경 주체와 같은 애플리케이션 정보는 도메인에서 지정합니다.

`@AfterLoad`는 엔티티를 복원한 뒤 실행합니다. 엔티티 저장과 삭제에는 `@BeforeInsert`, `@AfterInsert`, `@BeforeUpdate`, `@AfterUpdate`, `@BeforeRemove`, `@AfterRemove`를 적용합니다. After Hook이 실행된 뒤에도 외부 트랜잭션은 롤백될 수 있습니다. `afterTransactionCommit`은 제공하지 않습니다.

### 직접 쓰기와 조건 검증

| 위치                         | `undefined`                           | `null`                      |
| ---------------------------- | ------------------------------------- | --------------------------- |
| 조회 조건                    | 해당 조건 생략                        | `IS NULL`                   |
| `update`와 `delete`의 조건   | 중첩 조건과 연산자 인자까지 거부      | `IS NULL`                   |
| 직접 수정할 데이터           | 해당 필드 생략                        | 허용한 컬럼에 SQL NULL 저장 |
| 새 인스턴스의 일반 컬럼      | INSERT에서 생략해 DB 기본값 허용      | 허용한 컬럼에 SQL NULL 저장 |
| 관리 인스턴스의 기존 값 변경 | 로딩한 값을 `undefined`로 바꾸면 오류 | 허용한 컬럼의 값 제거       |

```ts
// id가 undefined일 수 있다면 호출 전에 좁혀야 합니다.
if (id === undefined) throw new Error('새의 ID가 필요합니다.');

const affected = await entityManager.update(Bird, { id }, { name: '코코' }, { refresh: true });
```

쓰기 조건의 `undefined`는 컴파일 오류입니다. 선택적 프로퍼티에서 생략과 `undefined`를 구별하려면 [exactOptionalPropertyTypes](https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html)를 권장합니다. 타입 단언이나 JavaScript 호출로 검사를 우회한 값도 SQL 생성 전에 거부합니다. 예를 들어 `{ species: '왕관앵무', id: undefined }`에서 `id`를 생략하면 해당 종 전체가 변경될 수 있으므로 쿼리를 실행하지 않습니다.

- `update`와 `delete`는 영향받은 행 수를 반환합니다. 빈 조건 객체는 거부하고 전체 변경에는 `updateAll`과 `deleteAll`을 사용합니다. 빈 대상 배열은 0건입니다. 생략 후 비어 있는 수정 데이터도 오류입니다.
- 직접 쓰기는 엔티티 Hook을 호출하지 않습니다. 버전 컬럼은 직접 수정에서도 증가합니다. 낙관적 잠금이 필요하면 기존 버전을 조건에 넣고 영향받은 행 수를 확인합니다.
- 기본 `refresh: false`에서는 직접 수정 후 관리 인스턴스를 다시 읽지 않습니다. `refresh: true`는 대상 인스턴스와 Snapshot을 DB 값으로 갱신하므로 로컬 변경이 사라질 수 있습니다. 삭제가 확인된 객체는 추적에서 제외합니다.

### upsert

```ts
const bird = await entityManager.upsert(Bird, {
  where: { id: 42 },
  create: { name: '코코', species: '왕관앵무' },
  update: { name: '보리' },
});
```

`where`는 완전한 PK 또는 유일 키 하나를 식별해야 합니다. 식별값의 `undefined`와 모호한 충돌 대상은 거부합니다. 부분 유일 인덱스를 지원하는 어댑터에서는 선언한 정적 조건까지 일치해야 합니다. 생성 시 식별값을 `create`와 합치고, 기존 행이 있으면 `update`를 적용합니다. 생략 후 `update`가 비어 있으면 기존 행을 변경하지 않고 반환합니다.

반환값은 관리 인스턴스입니다. 동일한 PK의 객체가 이미 있으면 같은 객체를 사용합니다. 같은 필드에 미저장 변경이 있으면 충돌로 처리하고, SQL 실행 후에야 충돌을 알게 된 경우에도 해당 쓰기가 남지 않도록 합니다. 다른 필드의 미저장 변경을 저장 완료로 표시하지 않습니다. `refresh: true`를 명시하면 DB 값으로 덮어쓸 수 있습니다.

## 트랜잭션

### 책임과 전파

각 Galah 인스턴스의 `TransactionManager`가 `AsyncLocalStorage<TransactionContext>`를 소유합니다. 한 트랜잭션에는 `TransactionContext` 클래스의 인스턴스가 하나만 존재합니다. 별도의 범용 Container나 Provider는 두지 않습니다.

| 구성 요소                          | 책임                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------- |
| `@Transactional()`과 트랜잭션 콜백 | 동일한 TransactionManager로 진입                                          |
| `TransactionManager`               | 참여 여부 판단, Connection 획득과 반환, BEGIN, COMMIT, ROLLBACK           |
| `TransactionContext`               | Connection과 EntityManager 참조 보관, rollback-only 표시와 종료 상태 보호 |
| `AsyncLocalStorage`                | 비동기 호출 흐름에 같은 Context 참조 전파                                 |

Connection과 EntityManager 참조는 생성 시 고정합니다. `TransactionContext`는 상태를 비공개로 유지하고 메서드를 통해서만 전이를 허용합니다. 활성 상태에서 한 번 표시한 rollback-only는 해제할 수 없습니다. 커밋 또는 롤백으로 종료된 Context는 다시 활성화할 수 없습니다.

[TypeORM](https://typeorm.io/docs/transactions/)과 [Prisma](https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions)는 트랜잭션 콜백이 받은 객체를 사용해 작업을 전달합니다. Galah는 [MikroORM의 전파 방식](https://mikro-orm.io/docs/transactions)에 가깝습니다. 주입된 Repository가 호출 시점에 현재 범위를 찾으므로 도메인 서비스의 모든 메서드에 Context 인자를 추가할 필요가 없습니다.

### REQUIRED와 롤백

기본 전파 방식은 `REQUIRED`입니다. 같은 ORM의 활성 트랜잭션이 있으면 참여합니다. 없으면 최외곽 호출이 전용 Connection을 빌려 `BEGIN`을 실행하고 새 Context를 [AsyncLocalStorage.run](https://nodejs.org/api/async_context.html)으로 전파합니다. 참여한 Repository, QueryBuilder, Raw SQL은 모두 이 Connection을 사용합니다.

예를 들어 `registerBird`와 그 안에서 호출하는 `assignCage`에 모두 `@Transactional()`을 붙였다고 가정합니다.

1. `registerBird`가 트랜잭션을 시작하고 새를 저장합니다.
2. `assignCage`는 같은 Context에 참여합니다. 여기서 예외가 메서드 밖으로 나오면 TransactionManager가 `markRollbackOnly()`를 호출합니다.
3. `registerBird`가 예외를 잡아 정상 반환하더라도 최외곽 TransactionManager는 `isRollbackOnly()`를 확인해 롤백하고 호출자에게 실패를 알립니다. 먼저 저장한 새도 DB에 남지 않습니다.
4. 성공한 경로에서만 최외곽 호출이 커밋합니다. 어느 경로에서든 최외곽 호출이 Context를 종료하고 Connection을 정리합니다.

커밋 시 다른 인스턴스를 자동으로 저장하지 않습니다. 롤백 시 ORM이 주입한 생성값, refresh 결과, Snapshot, Identity Map 등록 및 삭제 상태를 복원합니다. 사용자가 직접 변경한 모든 JavaScript 객체나 이미 보낸 외부 요청까지 되돌릴 수는 없습니다.

한 트랜잭션 안에서 시작한 `Promise.all`은 같은 Context를 공유합니다. 독립적인 병렬 작업은 각각의 실행 범위와 변경 추적 상태를 사용합니다. 요청 객체의 단일 필드에 현재 트랜잭션을 덮어쓰지 않습니다. 종료된 Context를 물려받은 비동기 작업은 반환된 Connection을 재사용하거나 다른 연결로 쓰기를 계속할 수 없습니다.

## 스키마와 오류

- `@Index`는 단일 및 복합 인덱스를 표현합니다. 복합 인덱스의 컬럼 순서와 컬럼별 `ASC`, `DESC`를 보존합니다. Galah는 FK 컬럼에 인덱스를 일괄 추가하지 않습니다.
- 단일 컬럼의 `unique: true`와 클래스 수준의 `@Unique`를 지원합니다. 부분 인덱스를 지원하는 어댑터에서는 조건을 정적으로 선언합니다. `@Check`는 조건 객체나 표현식 콜백을 사용합니다.
- 명시한 이름을 우선하고, 자동 이름은 물리 테이블명과 컬럼명 등으로 결정합니다. 길이 제한으로 축약하거나 이름 충돌을 해소할 때 동일한 입력에 동일한 접미사를 사용합니다. 명시한 이름이 유효하지 않으면 오류로 보고합니다.
- DB 제약 조건 위반은 `ConstraintError`의 하위 타입으로 변환합니다. 예를 들어 유일성 위반은 `UniqueConstraintError`입니다. 원래 오류는 `cause`에 보존하고 드라이버가 제공한 제약 조건명, 테이블명, 컬럼명을 함께 노출합니다.

### 어댑터 동작 예시

README의 MySQL 설정을 예로 들면 다음과 같습니다.

- 한 트랜잭션은 [하나의 세션](https://dev.mysql.com/doc/refman/8.4/en/commit.html)을 사용합니다. 쓰기 시각은 [명령 시작 시점](https://dev.mysql.com/doc/refman/8.4/en/date-and-time-functions.html)을 기준으로 기록하고 Cursor에는 [소수 초 정밀도](https://dev.mysql.com/doc/refman/8.4/en/fractional-seconds.html)를 보존합니다. 저장 기능을 구현할 때 [`DATETIME(3)`](https://dev.mysql.com/doc/refman/8.4/en/datetime.html) 값은 UTC 기준으로 쓰고 읽습니다.
- [`ON DUPLICATE KEY UPDATE`](https://dev.mysql.com/doc/refman/8.4/en/insert-on-duplicate.html)는 다른 유일 키의 충돌에도 반응합니다. 지정한 키와 다른 행을 수정할 수 있는 쓰기는 거부합니다.
- MySQL이 [필요한 FK 인덱스](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html)를 자동 생성할 수 있습니다. [인덱스 정의](https://dev.mysql.com/doc/refman/8.4/en/create-index.html)에 `WHERE` 절을 사용할 수 없으므로 부분 인덱스는 초기화 시 거부합니다.

## 마이그레이션

[버전 관리하는 Schema Snapshot](https://mikro-orm.io/docs/migrations)과 TypeScript Migration 클래스의 `up()`, `down()`을 결합합니다. Snapshot은 마이그레이션 버전별로 보관합니다. Unit of Work가 엔티티의 변경을 감지할 때 쓰는 Snapshot과는 별개입니다.

| CLI                                           | 동작                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------- |
| `bunx galah migration:create AddBandNumber`   | 수동으로 편집할 빈 Migration 생성                                         |
| `bunx galah migration:generate AddBandNumber` | 최신 Schema Snapshot과 현재 엔티티를 비교해 Migration 및 새 Snapshot 생성 |
| `bunx galah migration:run`                    | 미적용 Migration 실행                                                     |
| `bunx galah migration:revert`                 | 마지막으로 적용한 Migration의 `down()` 실행                               |
| `bunx galah migration:status`                 | 파일 목록과 DB의 적용 이력 비교                                           |
| `bunx galah migration:check`                  | 마지막으로 적용한 버전의 Snapshot과 실제 DB 스키마 비교                   |

예를 들어 004까지 생성하고 002까지만 적용했다면 다음 변경은 004와 비교해 생성합니다. DB 검증 기준은 002입니다. 003과 004가 미적용 상태라는 이유로 DB가 잘못된 것으로 판단하지 않습니다.

생성과 실행은 분리합니다. 자동으로 추측하기 어려운 이름 변경이나 데이터 손실 가능성이 있는 변경은 검토 대상으로 드러냅니다. 수동 SQL을 편집한 뒤에는 빈 DB에 이력을 순서대로 적용하고 결과를 Snapshot과 대조합니다.

## 로깅

기본 로그는 `error`와 `warn`입니다. `query`, `query-parameters`, `slow-query`, `schema`, `migration`, `debug`를 선택적으로 켭니다. `slowQueryThreshold`는 밀리초 단위입니다. 바인딩 값과 민감한 DB 오류 상세 정보는 기본 로그에서 제외합니다. 애플리케이션의 Logger 클래스를 지정할 수 있습니다.

## 구현 순서와 검증

다음 순서는 각 단계에서 확인할 수 있는 동작을 기준으로 잡았습니다. 구현 완료 목록은 아닙니다.

| 순서 | 구현 범위                 | 통과해야 할 대표 시나리오                                                                                                    |
| ---- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1    | 패키지와 Metadata         | Bun 직접 실행과 `tsc` 빌드에서 매핑을 확인합니다. 별칭, nullable, 복합 PK 순서, 중복 등록을 검증합니다.                      |
| 2    | DB 어댑터와 쿼리          | 경로 자동완성과 잘못된 Alias의 타입 오류를 검사합니다. 실제 SQL의 식별자, 값 바인딩, 쓰기 조건 방어를 검증합니다.            |
| 3    | EntityManager와 변경 추적 | 같은 범위의 객체 동일성, 요청 간 격리, 무변경 저장, 버전 충돌, Projection과 직접 쓰기를 확인합니다.                          |
| 4    | 트랜잭션과 Hook           | 중첩 실패를 잡아도 전체가 롤백되는지, 병렬 요청이 섞이지 않는지, 생성 PK와 Snapshot이 복원되고 연결이 반환되는지 확인합니다. |
| 5    | 관계와 페이지네이션       | 부분 로딩으로 인한 오삭제, Join 중복, 동일 정렬값과 NULL, 마이크로초가 다른 행의 누락 및 중복을 검사합니다.                  |
| 6    | Migration과 CLI           | 미적용 이력과 실제 스키마 불일치를 구별합니다. 빈 DB에서 전체 적용, 되돌리기, 재적용을 검증합니다.                           |
