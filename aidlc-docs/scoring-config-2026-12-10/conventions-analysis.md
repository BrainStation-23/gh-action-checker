# Code conventions per stack: what runs today, gaps, free tier

Source: MegaLinter v8.8.0 flavour lists (`flavors/<name>/flavor.json`) and descriptors, `config/stacks.yml`
(`lint_flavor`), `scripts/scan_tools.py` (flavour choice), `config/settings.conf` (lint settings). Read on
2026-12-10. Not yet confirmed by a real run on a learner repo.

## 1. What the lint job runs per stack

| Stack | Flavour | Convention tools in it | Standard checked by default |
|---|---|---|---|
| php (laravel, symfony) | php | PHPCS, PHP-CS-Fixer, PHPStan, Psalm, PHPLint | PSR-12 (MegaLinter's phpcs.xml is PSR12; PHP-CS-Fixer default rules @PSR12); PHPStan level 0 |
| node, react, vue, angular, react-native, playwright, cypress | javascript | ESLint (JS, TS, JSX, TSX), standard or Prettier | the repo's ESLint config; style: standard (no semicolons) unless `JAVASCRIPT_DEFAULT_STYLE=prettier` |
| python | python | Ruff, Ruff format, Pylint, Flake8, Black, isort, mypy, Pyright, Bandit | PEP 8 (several overlapping tools) |
| dotnet | dotnet | dotnet format, CSharpier, Roslynator | .editorconfig of the repo, else defaults |
| dotnet + a JS stack | dotnetweb | the dotnet and javascript tools | as above |
| go | go | golangci-lint, revive | gofmt and go vet rules inside golangci-lint |
| rust | rust | Clippy | Clippy defaults (no rustfmt) |
| java | java | Checkstyle, PMD | Checkstyle's default (Sun) rules unless the repo has its own |
| kotlin, android | cupcake | ktlint, detekt | Kotlin coding conventions |
| ios (swift) | swift | SwiftLint | SwiftLint defaults |
| flutter (dart) | cupcake | none | not checked: no Dart linter in cupcake (Dart is only in the full image) |
| static (html, css) | cupcake | Stylelint, HTMLHint, djLint | defaults |
| other mixes | cupcake | as listed for cupcake | C# is not in cupcake: a dotnet part mixed with flutter or python goes unlinted |

## 2. Gaps and blockers

| # | Gap | Effect | Fix |
|---|---|---|---|
| G1 | Flutter / Dart has no linter in its flavour | lint passes without checking Dart | run `flutter analyze` and `dart format --set-exit-if-changed .` after `flutter pub get` |
| G2 | ESLint turns on only with `.eslintrc*` or `package.json` `eslintConfig`; `eslint.config.js` (ESLint 9 flat config, the default of new Vite, Next and Angular projects) is not in the list | ESLint likely skipped on new projects (to confirm on a real run) | run `npx eslint .` after `npm ci`, using the project's own config |
| G3 | JS/TS style defaults to standard (no semicolons) | code written in the Angular or React default style fails | set `JAVASCRIPT_DEFAULT_STYLE=prettier` and `TYPESCRIPT_DEFAULT_STYLE=prettier`, or turn the style linters off |
| G4 | The lint job has no dependencies installed | PHPStan, Psalm, mypy, Pyright, type-aware ESLint and golangci-lint report false errors (unknown classes, missing imports) | run the type checks in the test job, after the install |
| G5 | PHPStan at level 0 | almost nothing beyond syntax | level 5 (Larastan for Laravel) with `vendor/` present |
| G6 | No TypeScript type check | type errors pass | `npx tsc --noEmit` when `tsconfig.json` exists |
| G7 | Rust has no rustfmt; Java Checkstyle uses Sun rules | Rust style unchecked; Java very noisy | `cargo fmt --check`; Checkstyle Google rules or the repo's own |
| G8 | C# unlinted in mixes other than dotnet + JS | silent pass | add a mixed flavour, or the conventions check below |
| G9 | Overlapping Python tools (Pylint, Flake8, Black, Ruff) | many duplicate findings, harsh for a 2-3 hour task | keep Ruff and Ruff format; disable Pylint, Flake8, Black, isort |

## 3. Proposal: a `conventions` check

One check per part, run in the test job right after `install` (dependencies present), commands kept as data in
`config/stacks.yml` under `conventions:` so a stack changes without a code change:

| Stack | Commands |
|---|---|
| php | `vendor/bin/phpstan analyse --level=5` (installed on the fly when the repo has none), `vendor/bin/phpcs --standard=PSR12 app` or `php-cs-fixer check` |
| node family | `npx tsc --noEmit` when `tsconfig.json` exists, `npx eslint .` when an ESLint config exists |
| python | `ruff check .`, `ruff format --check .` |
| dotnet | `dotnet format --verify-no-changes` |
| go | `test -z "$(gofmt -l .)"`, `go vet ./...` |
| rust | `cargo fmt --check`, `cargo clippy -- -D warnings` |
| java | `./gradlew check` or `mvn -B checkstyle:check` when configured |
| kotlin, android | `./gradlew ktlintCheck detekt lint` when configured |
| flutter | `flutter analyze`, `dart format --set-exit-if-changed .` |
| ios | `swiftlint` |

Scored as a `should` item in `config/scoring.yml` (listed to fix next, not needed to pass), partial = share of
commands that passed. Needs a workflow change in the test job, so it waits for the owner's go-ahead.

## 4. Free tier

| Item | Limit | Effect here |
|---|---|---|
| GitHub Actions minutes | free and unlimited on standard runners for public repos (this checker repo is public) | no cost |
| Job time | 6 hours a job | the slowest job (MegaLinter full image, iOS build) stays far below |
| Concurrent jobs | 20 on the Free plan (5 macOS); more on Team or Enterprise | a 15-learner module queues a few jobs; iOS waits most |
| CodeQL | free for public repos | covered |
| SonarCloud | free for public projects | covered; needs the `SONAR_TOKEN` secret |
| MegaLinter, Gitleaks, Trivy, Semgrep CE | open source, free | covered |
| GitHub Pages | free for public repos | covered |
| Artifacts | kept 90 days by default | lint reports expire; scores are saved in git |

No paid tool is needed for any check in sections 1 and 3. The remaining limits are technical (G1-G9), not cost.
