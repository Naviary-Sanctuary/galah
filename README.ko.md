# Galah

[English](README.md) · **한국어**

**TypeScript로 말하세요. Galah가 SQL로 옮깁니다.**

Galah는 Bun과 Node.js를 위한 TypeScript ORM입니다. Data Mapper 패턴을 따르며, 도메인 클래스에 데코레이터로 매핑을 선언하고 요청마다 독립된 `EntityManager`를 사용합니다.

> **설계 단계** · 이 저장소에는 아직 ORM과 CLI 구현이 없습니다. 아래 예시는 구현할 공개 API의 동작을 설명합니다.

[엔티티와 매핑](docs/design.ko.md#엔티티와-매핑) · [조회와 타입](docs/design.ko.md#조회와-타입) · [쓰기와 변경 추적](docs/design.ko.md#쓰기와-변경-추적) · [트랜잭션](docs/design.ko.md#트랜잭션) · [마이그레이션](docs/design.ko.md#마이그레이션)

## 객체를 수정할 때와 일부 필드만 읽을 때

새의 이름을 바꾸려면 조회한 `Bird`에서 도메인 메서드를 호출하고 `save`로 변경을 저장합니다.

```ts
await orm.runInContext(async (entityManager) => {
  const bird = await entityManager.findOneOrFail(Bird, { where: { id: 42 } })

  bird.rename('보리')
  await entityManager.save(bird)
})
```

같은 작업 범위에서 같은 PK의 새를 다시 조회하면 같은 인스턴스를 받습니다. `save(bird)`는 이 새의 변경분과 명시적으로 허용한 Cascade만 저장합니다.

목록 화면에서 `select`를 사용하면 **선택한 필드만 가진 일반 객체**를 받습니다. 이 결과는 Identity Map에 등록되지 않습니다. 아래 예시의 `entityManager`는 `runInContext`가 전달한 인스턴스입니다.

```ts
const birds = await entityManager.find(Bird, {
  select: { id: true, name: true, cage: { name: true } },
})

// Array<{ id: number, name: string, cage: { name: string } | null }>
```

| 하려는 일 | 사용할 API | 결과 |
| --- | --- | --- |
| 새 인스턴스 저장 | `save(bird)` | PK가 있어도 INSERT |
| 관리 중인 인스턴스 저장 | `save(bird)` | 변경된 필드만 UPDATE |
| 선택한 PK로 직접 수정 | `update(Bird, { id }, { name })` | 다시 조회하지 않고 수정한 행 수 반환 |
| 고유 키로 생성 또는 갱신 | `upsert(Bird, { where, create, update })` | 관리되는 인스턴스 반환 |

## 엔티티와 초기화

Galah는 단일 `galah` 패키지에 DB별 어댑터를 포함합니다. 사용할 DB의 클라이언트를 별도로 설치하고 엔티티를 불러오기 전에 `reflect-metadata`를 import합니다.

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

### 엔티티 선언

```ts
// entities.ts
import 'reflect-metadata'
import { Column, Entity, ManyToOne, PrimaryColumn } from 'galah'

@Entity()
export class Cage {
  @PrimaryColumn()
  id!: number

  @Column()
  name!: string
}

@Entity()
export class Bird {
  @PrimaryColumn()
  id!: number

  @Column()
  name!: string

  @Column()
  species!: string

  @ManyToOne(() => Cage, { nullable: true })
  cage?: Cage | null

  rename(name: string) {
    this.name = name
  }
}
```

애플리케이션과 CLI는 같은 설정을 사용합니다. 엔티티는 클래스 참조와 glob 패턴을 함께 등록할 수 있습니다. 아래 설정은 MySQL을 사용한 예시입니다.

```ts
// galah.config.ts
import type { GalahOptions } from 'galah'
import { Bird, Cage } from './entities'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error('DATABASE_URL이 필요합니다.')

export default {
  type: 'mysql',
  url: databaseUrl,
  entities: [Bird, Cage],
  migrations: { path: './migrations' },
} satisfies GalahOptions
```

```ts
// main.ts
import { Galah } from 'galah'
import configuration from './galah.config'
import { Bird } from './entities'

const orm = await Galah.initialize(configuration)

try {
  await orm.runInContext(async (entityManager) => {
    const bird = new Bird()
    bird.id = 42
    bird.name = '코코'
    bird.species = '왕관앵무'
    await entityManager.save(bird)
  })
} finally {
  await orm.close()
}
```

이 예시는 한 번 실행하는 스크립트입니다. 서버에서는 시작할 때 한 번 초기화하고, 요청마다 `runInContext`를 호출하며, 서버 종료 시 `close`합니다. 초기화는 스키마를 변경하지 않습니다.

## 타입으로 검증하는 QueryBuilder

```ts
const rows = await entityManager
  .createQueryBuilder(Bird, 'bird')
  .leftJoin('bird.cage', 'cage')
  .where('bird.id', '=', 42)
  .orderBy('cage.name', 'ASC')
  .select({ species: 'bird.species', cageName: 'cage.name' })
  .getMany()

// Array<{ species: string, cageName: string | null }>
```

`'bird.specise'` 같은 오타, Join 전의 `'cage.name'`, 숫자 필드에 대한 문자열 비교는 타입 오류입니다. `LEFT JOIN`으로 인해 값이 없을 수 있는 `cageName`은 `null`을 포함합니다. [타입 추론의 범위와 Raw SQL](docs/design.ko.md#querybuilder와-raw-sql)에서 예외를 설명합니다.

## 서비스 메서드의 트랜잭션

```ts
import { Transactional, type Repository } from 'galah'
import { Bird } from './entities'

class BirdService {
  constructor(private readonly birdRepository: Repository<Bird>) {}

  @Transactional()
  async rename(id: number, name: string) {
    const bird = await this.birdRepository.findOneOrFail({ where: { id } })
    bird.rename(name)
    await this.birdRepository.save(bird)
  }
}
```

`@Transactional()`은 진행 중인 트랜잭션에 참여하고, 없으면 새로 시작합니다. 주입된 Repository는 호출 시점에 현재 트랜잭션의 연결을 찾습니다. `TransactionManager`가 `AsyncLocalStorage`로 같은 `TransactionContext`를 전파하므로 서비스마다 인자를 추가할 필요가 없습니다. [중첩 호출과 롤백 규칙](docs/design.ko.md#트랜잭션)을 참고하세요.

## 설계와 구현 순서

[상세 설계](docs/design.ko.md)에는 각 API가 공유하는 규칙과 [구현 시 검증할 시나리오](docs/design.ko.md#구현-순서와-검증)를 정리했습니다.

[MIT License](LICENSE)
