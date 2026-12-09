# Application design

AI-DLC stage: Application Design. Diagrams are Mermaid blocks (GitHub draws them) or images in this folder.

## Architecture
<Style (for example layered, modular monolith, client and API) and why.>

### Architecture diagram
<A Mermaid flowchart or C4 diagram of clients, API, workers, database, cache, queue, storage and outside services.>

## Components
| Component | Responsibility | Talks to |
|---|---|---|
| <component> | <what it does> | <other components> |

## API design
<Resources, main endpoints, auth, error format, versioning. The full contract: `docs/api/openapi.yaml`.>

### Main flow
<A Mermaid sequence diagram of one important flow, for example approving a request.>

## Security design
<Authentication, roles and permissions, input validation, secrets, file uploads.>

## Deployment
<Containers and how they start (`docker compose up`), environment variables, health checks.>

## Data model
Full model and ERD: `data-model.md`.
