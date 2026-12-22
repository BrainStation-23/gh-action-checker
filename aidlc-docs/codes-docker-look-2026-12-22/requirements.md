# Folders, Docker, secrets and look · requirements

| ID | Requirement |
|---|---|
| CD-1 | The app follows the `codes/` and `docker/` layout of the owner's other projects: `codes/backend`, `codes/frontend`, everything Docker in `docker/`. |
| CD-2 | `scripts/`, `config/`, `modules/`, `docs/`, `starter/` and the workflows stay where they are: the check run and learners' links use those paths, and moving them checks everyone again. |
| CD-3 | One container with fixed CPU, memory and process limits, published on 127.0.0.1 only, not root, read-only, no Linux capabilities, base images by digest, packages by hash. |
| CD-4 | The container reads marks, briefs and settings live from the repo and cannot write to it. The image holds no learner data. |
| CD-5 | Gitleaks passes on the whole history and on the files as they are. |
| CD-6 | The new site matches the old one where it had drifted, looks better, and is not slower. |
