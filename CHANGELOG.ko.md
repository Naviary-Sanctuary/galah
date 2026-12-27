# 변경 이력

[English](CHANGELOG.md) · **한국어**

## 미출시

### 추가

- Bun과 Node.js에서 MySQL과 PostgreSQL 연결을 확인하는 `Galah.initialize()`와 연결 풀을 종료하는 `orm.close()`
- 클래스와 glob 패턴을 함께 쓰는 엔티티 등록, DB별 컬럼 타입 추론, 복합 PK 순서 지정
- 테이블명, 컬럼 매핑, PK 순서를 읽기 전용으로 제공하는 [`orm.getMetadata()`](README.ko.md#연결과-매핑-확인)
- CommonJS와 ESM 진입점, 각 진입점에 대응하는 타입 선언을 생성하는 TypeScript 빌드
- `bun run check`로 실행하는 린트, 포맷 검사, 타입 검사, 빌드와 Lefthook을 이용한 커밋 전 검사
- 영문·한국어 [API 미리보기](README.ko.md#api-미리보기), [설계 문서](docs/design.ko.md), [기여 가이드](CONTRIBUTING.ko.md)
