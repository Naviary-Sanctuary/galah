# Galah 기여 가이드

[English](CONTRIBUTING.md) · **한국어**

Galah는 개발 초기 단계입니다. [README](README.ko.md)에서 현재 빌드할 수 있는 부분과 설계 중인 API를 구분해 소개합니다. [구현 계획](docs/design.ko.md#구현-순서와-검증)에서 단계별로 검증할 동작을 확인할 수 있습니다.

## 기여 방법

- [버그 신고](https://github.com/Naviary-Sanctuary/galah/issues/new?template=bug_report.yml)에는 최소 재현 예시, 확인한 커밋, 관련 런타임과 TypeScript 버전을 적어주세요.
- [기능 제안](https://github.com/Naviary-Sanctuary/galah/issues/new?template=feature_request.yml)에는 기대하는 결과나 추론 타입을 짧은 TypeScript 예시로 보여주세요. 기존 호출 코드에 어떤 영향이 있는지도 설명해 주세요.
- 문서를 수정할 때는 해당 부분의 링크를 Pull Request에 남겨주세요. 작은 수정은 바로 Pull Request를 열어도 됩니다.

새 이슈를 열기 전에 [기존 이슈](https://github.com/Naviary-Sanctuary/galah/issues)를 확인해 주세요. 취약점은 [보안 정책](SECURITY.ko.md)에 따라 신고해 주세요.

## 로컬 개발 환경

포크한 저장소에서 `main`을 기준으로 브랜치를 만드세요. [`mise.toml`](https://github.com/Naviary-Sanctuary/galah/blob/main/mise.toml)에 지정한 Bun 1.5.0을 사용합니다.

```sh
bun install --frozen-lockfile
bun run check
```

`bun run check`와 단위 테스트에는 DB 연결이 필요하지 않습니다.

| 명령어              | 동작                                                                          |
| ------------------- | ----------------------------------------------------------------------------- |
| `bun run lint`      | Oxlint로 소스 코드를 검사합니다. 자동 수정은 `bun run lint:fix`로 적용합니다. |
| `bun run fmt:check` | 파일을 변경하지 않고 포맷을 검사합니다. `bun run fmt`로 Oxfmt를 적용합니다.   |
| `bun run typecheck` | 파일을 생성하지 않고 `src/`와 `tests/`의 TypeScript 타입을 검사합니다.        |
| `bun run build`     | `src/`를 컴파일해 `dist/`에 JavaScript와 타입 선언을 생성합니다.              |
| `bun run check`     | 린트, 포맷 검사, 타입 검사, 빌드를 순서대로 실행합니다.                       |
| `bun run test`      | Bun에서 단위 테스트와 URL을 설정한 DB의 통합 테스트를 실행합니다.             |
| `bun run test:node` | `tsc`로 컴파일한 통합 테스트를 Node.js에서 실행합니다.                        |

테스트는 `src/`와 같은 디렉터리 구조로 `tests/`에 작성합니다. DB 연결을 확인하려면 폐기 가능한 테스트 DB의 URL을 `GALAH_TEST_MYSQL_URL` 또는 `GALAH_TEST_POSTGRES_URL`에 설정한 뒤 두 테스트 명령을 실행하세요. URL을 설정하지 않은 DB는 건너뜁니다. 두 DB를 모두 검증하려면 두 변수 모두 설정하세요. Node.js 테스트에는 Node.js 22.17 이상을 권장합니다.

VS Code에 권장 확장인 Oxc를 설치하면 저장 시 자동으로 포맷을 적용합니다. 파일명에는 `column-declaration.ts`처럼 kebab-case를 사용합니다.

### Git 훅

의존성을 설치할 때 Lefthook이 pre-commit 훅을 설치할 수 있습니다. 설치 스크립트를 건너뛰려면 `bun install --frozen-lockfile --ignore-scripts`를 실행하세요. 나중에 훅을 설치하거나 복구하려면 `bun run hooks:install`을 실행하세요.

훅은 스테이징한 파일의 린트와 포맷을 검사합니다. TypeScript 또는 JSON 파일이 바뀌면 프로젝트 전체의 타입도 검사합니다. 파일을 자동으로 수정하거나 스테이징하지 않습니다.

## 변경 사항 검증

바뀐 동작에 맞는 검사를 선택하고 실행한 명령과 결과를 Pull Request에 남겨주세요.

- **공개 타입** — 올바른 타입 추론과 잘못된 호출의 거부를 함께 검증합니다. 필드 경로를 변경했다면 `bird.species`와 오타가 있는 `bird.specise`를 모두 확인합니다.
- **런타임 동작** — JavaScript에서 전달할 수 있는 잘못된 입력을 검증합니다. 데코레이터 메타데이터를 변경했다면 Bun으로 직접 실행한 결과와 Node.js에서 빌드 결과물을 실행한 결과를 비교합니다.
- **데이터베이스 동작** — 폐기 가능한 테스트 DB에 가상 데이터를 넣어 SQL, 바인딩 값, 실행 후 행을 확인합니다. 쓰기 요청이 거부되면 행이 그대로인지도 검증합니다.

## Pull Request

하나의 변경 목적에 집중해 주세요. 변경 이유와 기존 호출 코드에 미치는 영향, 실행하지 못한 검사를 알려주세요. 공개 API나 영속성 동작에 영향을 주는 큰 변경은 구현 전에 이슈에서 먼저 논의해 주세요.

영문·한국어 문서를 함께 수정해 주세요. 양쪽 예시가 같은 동작을 보여주는지 확인하고 본문에서는 같은 언어의 문서로 연결해 주세요. GitHub 이슈와 Pull Request 양식은 영어로만 관리합니다. 사용자에게 영향을 주는 변경은 [변경 이력](CHANGELOG.ko.md)에 기록해 주세요.

토론과 리뷰에서는 [행동 강령](CODE_OF_CONDUCT.ko.md)을 지켜주세요.
