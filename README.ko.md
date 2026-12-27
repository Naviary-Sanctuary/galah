# Galah

[English](README.md) · **한국어**

**TypeScript로 말하세요. Galah가 SQL로 옮깁니다.**

Galah는 Data Mapper 패턴을 따르는 Bun과 Node.js용 TypeScript ORM입니다. 도메인 클래스에 동작을 정의하고, 데코레이터로 매핑을 선언하고, `save`로 변경 사항을 명시적으로 저장합니다.

> **개발 중** · 현재 MySQL과 PostgreSQL에 연결하고, 엔티티 매핑을 확인한 뒤 연결을 종료할 수 있습니다. 조회, 저장, 관계 매핑과 마이그레이션은 [설계 단계](docs/design.ko.md)입니다.

[소스에서 빌드하기](#소스에서-빌드하기) · [연결과 매핑 확인](#연결과-매핑-확인) · [API 미리보기](#api-미리보기) · [설계](docs/design.ko.md) · [변경 이력](CHANGELOG.ko.md) · [기여 가이드](CONTRIBUTING.ko.md)

## 소스에서 빌드하기

[`mise.toml`](https://github.com/Naviary-Sanctuary/galah/blob/main/mise.toml)에 지정한 Bun 1.5.0을 사용합니다. 아래 단계에는 데이터베이스 연결이나 환경 변수 설정이 필요하지 않습니다.

```sh
git clone https://github.com/Naviary-Sanctuary/galah.git
cd galah
bun install --frozen-lockfile
bun run typecheck
bun run build
```

빌드하면 `dist/`에 CommonJS와 ESM 진입점, 각 진입점에 대응하는 타입 선언이 생성됩니다. 포맷 설정, Git 훅, 전체 검사 방법은 [기여 가이드](CONTRIBUTING.ko.md)를 참고해 주세요.

## 연결과 매핑 확인

Bun은 내장 SQL을 사용합니다. Node.js에서는 MySQL에 `mysql2`, PostgreSQL에 `pg`가 필요합니다. 두 런타임 모두 엔티티를 불러오기 전에 `reflect-metadata`를 import합니다. 저장소의 개발 의존성에는 세 패키지가 모두 포함되어 있습니다.

### TypeScript 설정

기존 `tsconfig.json`의 `compilerOptions`에 아래 옵션을 추가합니다. `target`과 `module`은 프로젝트 설정을 유지합니다.

```json
{
  "compilerOptions": {
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "strict": true,
    "exactOptionalPropertyTypes": true
  }
}
```

- **데코레이터 기반 타입 추론에 필요한 설정** — `experimentalDecorators`는 레거시 데코레이터를 활성화하고, `emitDecoratorMetadata`는 Galah가 런타임에 읽을 타입 정보를 생성합니다.
- **타입 안전성을 위한 권장 설정** — `strict`와 `exactOptionalPropertyTypes`를 함께 켜면 `{ id?: number }` 타입의 조건에서 `{}`는 허용하고 `{ id: undefined }`는 컴파일 오류로 처리합니다.

### 실행 예제

빌드 후 저장소 루트에 아래 코드를 `demo.mts`로 저장합니다. `DATABASE_TYPE`을 `mysql` 또는 `postgres`로, `DATABASE_URL`을 해당 DB의 연결 URL로 설정하고 `bun run demo.mts`를 실행하세요. 초기화 시 매핑을 검증하고 `SELECT 1`로 연결을 확인합니다. 기존 DB만 있으면 됩니다. 테이블을 생성하거나 변경하지 않습니다.

```ts
import 'reflect-metadata';
import { Column, Entity, Galah, PrimaryColumn, PrimaryKeyOrder } from 'galah';

@Entity({ name: 'birds' })
@PrimaryKeyOrder('sanctuaryId', 'ringNumber')
class Bird {
  @PrimaryColumn()
  readonly ringNumber!: string;

  @PrimaryColumn()
  readonly sanctuaryId!: number;

  @Column()
  hatchedAt!: Date;
}

const type = process.env.DATABASE_TYPE;
const url = process.env.DATABASE_URL;
if (type !== 'mysql' && type !== 'postgres') throw new Error('Set DATABASE_TYPE to mysql or postgres.');
if (!url) throw new Error('DATABASE_URL is required.');

const orm = await Galah.initialize({ type, url, entities: [Bird] });
try {
  const { tableName, columns, primaryColumns } = orm.getMetadata(Bird);
  console.log(
    tableName,
    primaryColumns.map((column) => column.name),
  );
  console.table(columns);
} finally {
  await orm.close();
}
```

`getMetadata(Bird)`는 읽기 전용 매핑을 반환합니다. `columns`는 선언 순서를 유지하고, `primaryColumns`는 지정한 순서대로 `sanctuaryId`, `ringNumber`를 담습니다. `hatchedAt`은 MySQL에서 `DATETIME(3)`, PostgreSQL에서 `timestamptz(3)`으로 매핑됩니다.

## API 미리보기

이 아래의 예시는 앞으로 구현할 API를 보여줍니다.

### 객체를 수정할 때와 일부 필드만 읽을 때

새의 이름을 바꾸려면 조회한 `Bird`에서 도메인 메서드를 호출하고 `save`로 변경을 저장합니다.

```ts
await orm.runInContext(async (entityManager) => {
  const bird = await entityManager.findOneOrFail(Bird, { where: { id: 42 } });

  bird.rename('보리');
  await entityManager.save(bird);
});
```

같은 작업 범위에서 같은 PK의 새를 다시 조회하면 같은 인스턴스를 받습니다. `save(bird)`는 이 새의 변경분과 명시적으로 허용한 Cascade만 저장합니다.

목록 화면에서 `select`를 사용하면 **선택한 필드만 가진 일반 객체**를 받습니다. 이 결과는 Identity Map에 등록되지 않습니다. 아래 예시의 `entityManager`는 `runInContext`가 전달한 인스턴스입니다.

```ts
const birds = await entityManager.find(Bird, {
  select: { id: true, name: true, cage: { name: true } },
});

// Array<{ id: number, name: string, cage: { name: string } | null }>
```

| 하려는 일                | 사용할 API                                | 결과                                 |
| ------------------------ | ----------------------------------------- | ------------------------------------ |
| 새 인스턴스 저장         | `save(bird)`                              | PK가 있어도 INSERT                   |
| 관리 중인 인스턴스 저장  | `save(bird)`                              | 변경된 필드만 UPDATE                 |
| 선택한 PK로 직접 수정    | `update(Bird, { id }, { name })`          | 다시 조회하지 않고 수정한 행 수 반환 |
| 고유 키로 생성 또는 갱신 | `upsert(Bird, { where, create, update })` | 관리되는 인스턴스 반환               |

### 엔티티와 초기화

#### 엔티티 선언

```ts
// entities.ts
import 'reflect-metadata';
import { Column, Entity, ManyToOne, PrimaryColumn } from 'galah';

@Entity()
export class Cage {
  @PrimaryColumn()
  id!: number;

  @Column()
  name!: string;
}

@Entity()
export class Bird {
  @PrimaryColumn()
  id!: number;

  @Column()
  name!: string;

  @Column()
  species!: string;

  @ManyToOne(() => Cage, { nullable: true })
  cage?: Cage | null;

  rename(name: string) {
    this.name = name;
  }
}
```

`number` 프로퍼티에 `@Column()`을 붙이면 기본적으로 정수형에 매핑합니다. DB의 부동소수점 타입을 사용하려면 `@Column({ type: 'float' })`처럼 지정합니다. 타입별 옵션을 사용할 때는 `@Column({ type: 'varchar', length: 80 })`처럼 타입을 명시합니다. 자세한 내용은 [컬럼 옵션](docs/design.ko.md#컬럼-옵션)을 참고하세요.

애플리케이션과 CLI는 같은 설정을 사용합니다. 엔티티는 클래스 참조와 glob 패턴을 함께 등록할 수 있습니다. 아래 설정은 MySQL을 사용한 예시입니다.

```ts
// galah.config.ts
import type { GalahOptions } from 'galah';
import { Bird, Cage } from './entities';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL이 필요합니다.');

export default {
  type: 'mysql',
  url: databaseUrl,
  entities: [Bird, Cage],
  migrations: { path: './migrations' },
} satisfies GalahOptions;
```

```ts
// main.ts
import { Galah } from 'galah';
import configuration from './galah.config';
import { Bird } from './entities';

const orm = await Galah.initialize(configuration);

try {
  await orm.runInContext(async (entityManager) => {
    const bird = new Bird();
    bird.id = 42;
    bird.name = '코코';
    bird.species = '왕관앵무';
    await entityManager.save(bird);
  });
} finally {
  await orm.close();
}
```

이 예시는 한 번 실행하는 스크립트입니다. 서버에서는 시작할 때 한 번 초기화하고, 요청마다 `runInContext`를 호출하며, 서버 종료 시 `close`합니다. 초기화는 스키마를 변경하지 않습니다.

### 타입으로 검증하는 QueryBuilder

```ts
const rows = await entityManager
  .createQueryBuilder(Bird, 'bird')
  .leftJoin('bird.cage', 'cage')
  .where('bird.id', '=', 42)
  .orderBy('cage.name', 'ASC')
  .select({ species: 'bird.species', cageName: 'cage.name' })
  .getMany();

// Array<{ species: string, cageName: string | null }>
```

`'bird.specise'` 같은 오타, Join 전의 `'cage.name'`, 숫자 필드에 대한 문자열 비교는 타입 오류입니다. `LEFT JOIN`으로 인해 값이 없을 수 있는 `cageName`은 `null`을 포함합니다. [타입 추론의 범위와 Raw SQL](docs/design.ko.md#querybuilder와-raw-sql)에서 예외를 설명합니다.

### 서비스 메서드의 트랜잭션

```ts
import { Transactional, type Repository } from 'galah';
import { Bird } from './entities';

class BirdService {
  constructor(private readonly birdRepository: Repository<Bird>) {}

  @Transactional()
  async rename(id: number, name: string) {
    const bird = await this.birdRepository.findOneOrFail({ where: { id } });
    bird.rename(name);
    await this.birdRepository.save(bird);
  }
}
```

`@Transactional()`은 진행 중인 트랜잭션에 참여하고, 없으면 새로 시작합니다. 주입된 Repository는 호출 시점에 현재 트랜잭션의 연결을 찾습니다. `TransactionManager`가 `AsyncLocalStorage`로 같은 `TransactionContext`를 전파하므로 서비스마다 인자를 추가할 필요가 없습니다. [중첩 호출과 롤백 규칙](docs/design.ko.md#트랜잭션)을 참고하세요.

## 설계와 구현 순서

[구현 계획](docs/design.ko.md#구현-순서와-검증)에서 단계별로 검증할 시나리오를 확인할 수 있습니다. 세부 규칙은 [엔티티와 매핑](docs/design.ko.md#엔티티와-매핑), [조회와 타입](docs/design.ko.md#조회와-타입), [쓰기와 변경 추적](docs/design.ko.md#쓰기와-변경-추적), [트랜잭션](docs/design.ko.md#트랜잭션), [마이그레이션](docs/design.ko.md#마이그레이션)에 정리했습니다.

## 기여하기

재현 가능한 버그 신고, API 제안, 영문·한국어 문서 개선을 환영합니다. Pull Request를 열기 전에 [기여 가이드](CONTRIBUTING.ko.md)와 [행동 강령](CODE_OF_CONDUCT.ko.md)을 읽어주세요.

취약점은 [보안 정책](SECURITY.ko.md)에 따라 비공개로 신고해 주세요.

## 라이선스

[MIT](LICENSE) © Naviary Sanctuary
