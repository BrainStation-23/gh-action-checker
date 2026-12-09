# Software Requirements Specification (SRS)

**BMAD agent:** <the agent you used, for example PM and Architect>

The engineering view: precise, testable requirements. Each ID here is traced to stories and tests.

## 1. Introduction
### Purpose
<What this document specifies.>

### Definitions
| Term | Meaning |
|---|---|
| <term> | <meaning> |

## 2. Overall description
### Product context
<Where the system sits and what it talks to (users, other systems, email, storage).>

### User classes and permissions
| Role | Permissions |
|---|---|
| <role> | <what it may do> |

### Operating environment
<Runtime, database, browsers or devices, Docker.>

## 3. Functional requirements
| ID | Requirement (the system shall …) | Input | Output | Business rule |
|---|---|---|---|---|
| FR-01 | <requirement> | <input> | <output> | <BR-xx> |

## 4. External interfaces
### User interface
<Main screens.>

### API
<Base path, auth, and where the OpenAPI document lives (for example `docs/api/openapi.yaml`).>

### Other systems
<Email, file storage, push notifications, and so on.>

## 5. Non-functional requirements
| ID | Requirement | How it is verified |
|---|---|---|
| NFR-01 | <requirement> | <test or measurement> |

## 6. Data requirements
<Main entities and retention; the full model is in `../application-design/data-model.md`.>

## 7. Traceability
| Requirement | Stories | Tests |
|---|---|---|
| FR-01 | <US-xx> | <test names or files> |
