# syntax=docker/dockerfile:1.29
# Two results: `prod` (the default) holds the built pages; `dev-pages` and `dev-site` read the code from the repo.
# Base images are pinned by digest: bump tag and digest together.
ARG PYTHON_IMAGE=python:3.15.3-alpine@sha256:13776e2caf0d34b5e76aedb7cec8682d4912b694e2cfda15ec7391124c1d211b
ARG NODE_IMAGE=node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33

FROM ${NODE_IMAGE} AS packages
ARG NPM_VERSION=12.2.3
RUN npm install --global --ignore-scripts --no-audit --no-fund "npm@${NPM_VERSION}"
WORKDIR /app/codes/frontend
COPY codes/frontend/package.json codes/frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --no-audit --no-fund

# The pages with every change shown at once. The code is mounted, so only new packages need a build.
FROM packages AS dev-pages
USER node
EXPOSE 8772
CMD ["npx", "--no-install", "vite", "--host", "0.0.0.0", "--strictPort", "--configLoader", "native"]

FROM packages AS pages
COPY codes/backend/resources/lang/ /app/codes/backend/resources/lang/
COPY codes/frontend/ ./
RUN npm run build

FROM ${PYTHON_IMAGE} AS deps
COPY codes/backend/requirements.txt /tmp/requirements.txt
RUN --mount=type=cache,target=/root/.cache/pip python -m venv --without-pip /opt/venv \
 && pip --disable-pip-version-check --python /opt/venv/bin/python install --require-hashes --only-binary :all: -r /tmp/requirements.txt

FROM ${PYTHON_IMAGE} AS dev-site
ENV PYTHONUTF8=1 PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PATH=/opt/venv/bin:$PATH
# git reads the learners' public repos: copies only, nothing in them is checked out or run.
# pip goes: nothing is installed at run time.
RUN apk upgrade --no-cache && apk add --no-cache git ca-certificates tzdata \
 && python -m pip uninstall --yes --quiet --root-user-action=ignore pip \
 && rm -rf /usr/local/lib/python3.*/ensurepip \
 && install -d -o 10001 -g 10001 /data/activity
ENV ACTIVITY_DIR=/data/activity LOG_FILE=/data/activity/logs/site.log
WORKDIR /app
COPY --from=deps /opt/venv /opt/venv
USER 10001:10001
EXPOSE 8000
CMD ["python", "codes/backend/main.py"]

FROM dev-site AS prod
USER root
COPY ARCHITECTURE.md README.md SECURITY.md SUBMISSION-FORMAT.md ./
COPY scripts/ scripts/
COPY codes/backend/ codes/backend/
COPY --from=pages /app/codes/frontend/dist codes/frontend/dist
# Mounted at run time, so the image itself holds no learner data.
RUN mkdir config modules starter \
 && python -m compileall -q scripts codes/backend /opt/venv
USER 10001:10001
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import urllib.request as web; web.urlopen('http://127.0.0.1:8000/api/health/ready', timeout=2)"]
