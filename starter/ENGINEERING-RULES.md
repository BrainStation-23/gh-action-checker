# Engineering rules

Rules every project follows, then the tools for your stack. The checker runs MegaLinter, your tests, Gitleaks,
Trivy, Semgrep and CodeQL; following these rules is how you pass them.

## 1. Common rules (every stack)

### Clean code
- Names say what a thing is or does; no one-letter names except loop indexes; no abbreviations nobody knows.
- A function does one thing: about 50 lines at most, cognitive complexity 15 at most (the checker measures it).
- Early return instead of nested `if`; no magic numbers or strings (named constants or configuration).
- No copy-paste: the checker flags more than 5% duplicated code.
- Comments explain *why*, never *what*; no commented-out code; no `TODO` left in the final submission.
- Should not: comments that repeat the code, or documents nobody asked for. The documents the brief and this
  starter list are enough; no extra notes, summaries or change logs.
- Should not: a screen that looks machine-made (filler text, random gradients, emoji for icons, a different style
  on every page). Real labels, one font, one spacing scale.
- Format with your stack's formatter before every commit.

### Structure
- Layers: controller or route (thin, HTTP only) → service (business rules) → repository (database only).
- Validate input at the boundary (DTO or schema); never trust the client.
- Configuration from environment variables with safe defaults, listed in `.env.example`; `CHANGE_ME` where a secret goes.
- Database changes only through migrations; seed data is invented (`acme`, `learner-1`).
- One error format for the whole API (`error`, `code`, field errors); no stack traces to the client.
- Structured logs without passwords, tokens or personal data.

### API
- REST with plural nouns (`/leave-requests/{id}`), correct status codes (201 on create, 404, 409, 422), pagination
  on lists, versioning when a mobile client exists (`/api/mobile/v1`).
- An OpenAPI 3 document committed at `docs/api/openapi.yaml` (or `.json`), kept in step with the code.

### Tests
- Every business rule in the brief (`*-BR-*`) has at least one unit test; name tests after the behaviour.
- Arrange, act, assert; one behaviour per test; no test depends on another or on the clock or network.
- Should: API tests for each role's allowed and refused actions (call each endpoint once with good input and once
  with bad: `201`, then `422`).
- Should: UI (end-to-end) tests for the main journeys, written with a browser test tool from the permitted list
  (`playwright`, `cypress`), in their own folder listed as a part in `SUBMISSION.md`
  (`- { path: e2e, stack: playwright }`). Once listed, the checker runs them with the unit tests, so keep them green.
- Coverage targets: project 1 60%, project 2 70%, project 3 80% of business logic. Write a coverage report (formats below).

### Security (OWASP Top 10)
- Parameterised queries or the ORM; never build SQL from strings.
- Authorisation checked on every route on the server, deny by default; users reach only their own records.
- Passwords hashed with bcrypt or argon2; tokens short-lived; login rate limited.
- File uploads: check type and size, store outside the web root, serve through short-lived links.
- Escape output; set security headers; restrict CORS to known origins.
- No high or critical vulnerable dependency; run your stack's audit command before submitting.
- Never commit a password, token, key or `.env`. Gitleaks scans the whole history of your branch, so a secret stays found even
  after deletion: if it happens, tell the trainer and rotate the secret.

### Git
- Must: every commit message starts with its type: `feat:`, `fix:`, `refactor:`, `docs:`, `test:` or `chore:`
  (`feat: apply for leave`, `fix: overlap check`). Commit small and often.
- Must not: an AI tool as co-author. No `Co-Authored-By:` line naming an AI tool; you are the author.
- Commit the lock file (`package-lock.json`, `composer.lock`, `poetry.lock` or `uv.lock`, `go.sum`, `Cargo.lock`,
  `pubspec.lock`, `packages.lock.json`).
- Must: keep the starter's `.gitignore`: it keeps out secrets, dependencies, builds, IDE files and AI tool folders
  (`.claude/`, `.cursor/`, `.agents/`, local skills and settings). Never commit one of those folders; if one
  slipped in, `git rm -r --cached .claude` and commit.
- Must: a `.dockerignore` beside each Dockerfile or at the top of the project (start from the starter's): at least
  `.git` and `.env`, so the image holds no history or secrets. The checker tests all three.

## 2. Per stack

| Stack | Lint and format | Unit tests | Coverage report | Dependency audit | OpenAPI |
|---|---|---|---|---|---|
| Node (Express, NestJS) | ESLint with typescript-eslint, Prettier, TypeScript `strict` | Jest or Vitest, Supertest for API | `coverage/lcov.info` | `npm audit --audit-level=high` | `@nestjs/swagger` or swagger-jsdoc, exported to `docs/api/` |
| React / Next.js | ESLint (react, react-hooks), Prettier | Vitest or Jest + React Testing Library; Playwright for end to end | `coverage/lcov.info` | `npm audit` | - |
| Vue / Nuxt | ESLint (eslint-plugin-vue), Prettier | Vitest + Vue Test Utils | `coverage/lcov.info` | `npm audit` | - |
| Angular | angular-eslint, Prettier, `strict` mode | Jasmine/Karma or Jest (`ng test --code-coverage`) | `coverage/**/lcov.info` | `npm audit` | - |
| React Native / Expo | ESLint (eslint-config-expo), Prettier | Jest + React Native Testing Library; Maestro or Detox for end to end | `coverage/lcov.info` | `npm audit` | - |
| .NET | `dotnet format`, built-in analyzers, `<Nullable>enable</Nullable>`, warnings as errors | xUnit or NUnit, `WebApplicationFactory` for API | Cobertura via coverlet (`--collect:"XPlat Code Coverage"`) | `dotnet list package --vulnerable` | Swashbuckle, NSwag or `Microsoft.AspNetCore.OpenApi`, exported to `docs/api/` |
| PHP (Laravel, Symfony) | Laravel Pint or PHP_CodeSniffer (PSR-12), PHPStan/Larastan level 5+ | PHPUnit or Pest | `--coverage-clover clover.xml` | `composer audit` | L5-Swagger, Scribe or NelmioApiDoc |
| Go | `gofmt`, golangci-lint | `go test ./...`, `httptest` | `-coverprofile=coverage.out` | `govulncheck ./...` | swaggo/swag or oapi-codegen |
| Rust | `rustfmt`, `clippy -D warnings` | `cargo test` | cargo-llvm-cov or tarpaulin (lcov) | `cargo audit` | utoipa |
| Python (Django, Flask, FastAPI) | Ruff (lint and format), mypy | pytest | pytest-cov `--cov-report=xml` | `pip-audit` | FastAPI's own, drf-spectacular or flask-smorest |
| Java (Spring) | Spotless or Checkstyle, SpotBugs or PMD | JUnit 5, MockMvc or Testcontainers | JaCoCo XML | OWASP Dependency-Check | springdoc-openapi |
| Kotlin | ktlint or detekt | JUnit 5 or Kotest | Kover or JaCoCo XML | OWASP Dependency-Check | springdoc-openapi (server) |
| Android | Android Lint, ktlint or detekt | JUnit + Robolectric; Espresso for UI | JaCoCo or Kover XML | Gradle dependency check | - (consumes the API) |
| iOS (Swift) | SwiftLint, swift-format | XCTest or Swift Testing | Xcode coverage (`-enableCodeCoverage YES`) | review Swift packages | - (consumes the API) |
| Flutter | `dart analyze` with flutter_lints or very_good_analysis, `dart format` | `flutter test`; `integration_test` | `flutter test --coverage` (`coverage/lcov.info`) | `dart pub outdated` | - (consumes the API) |
| Playwright / Cypress (QA) | ESLint with eslint-plugin-playwright or eslint-plugin-cypress | Page objects, tagged suites, no fixed waits, test data created by the test | HTML report in the repo's CI artifact | `npm audit` | Tests read the target's OpenAPI document for API tests |

### Mobile apps
- Talk to the backend only through its versioned API; generate the client from the OpenAPI document where you can.
- Store tokens in the platform's secure storage (Keychain, Keystore, `flutter_secure_storage`, `expo-secure-store`),
  never in plain preferences.
- No API keys or secrets in the app bundle; base URL from build configuration.
- Handle offline and slow networks: retries with the same client-generated id, clear error messages.

### QA (automation) projects
- A test plan first (`construction/build-and-test/build-and-test-summary.md`): scope, levels, environments, data.
- A trace matrix from every requirement ID to its tests.
- API, end-to-end and at least one load test (k6 or similar) against a running build of the target project.
