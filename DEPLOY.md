# Put the results app on a server

One container. It reads this repo, keeps a small copy of each learner's git history, and runs no learner code. The checks
stay on GitHub Actions, so the server needs no runner.

```mermaid
flowchart LR
  B["Browser"] -->|"HTTPS and login"| P["Caddy or nginx<br/>ports 80 and 443"]
  P -->|"127.0.0.1:8770"| A["The app<br/>one container"]
  A -->|"read only"| R["This repo<br/>marks, briefs, settings"]
  A --> V["Volume<br/>git history, saved answers, log files"]
  A -.->|"only if chosen"| D["Redis<br/>second container"]
  G["Code host"] -->|"git pull, by cron"| R
  G -->|"commits, runs, logs"| A
```

## Contents

1. [What the server needs](#1-what-the-server-needs)
2. [First start](#2-first-start)
3. [Name, HTTPS and login](#3-name-https-and-login)
4. [Settings](#4-settings)
5. [New marks by themselves](#5-new-marks-by-themselves)
6. [A new version, and going back](#6-a-new-version-and-going-back)
7. [Health and log](#7-health-and-log)
8. [What the containers may use](#8-what-the-containers-may-use)
9. [Backup](#9-backup)
10. [When something is broken](#10-when-something-is-broken)
11. [Before you share the address](#11-before-you-share-the-address)

## 1. What the server needs

| Need | How much |
|---|---|
| Linux with Docker Engine, the Compose plugin, `git` and `make` | any current release |
| Memory | 192 MB for the site, 96 MB more with Redis |
| CPU | half a core at most, a quarter more with Redis |
| Disk | 180 MB for the image and about 2 MB for each learner's history; building needs 2 GB for a while |
| Way out | HTTPS to the code host; for the build also to Docker Hub, npm, PyPI and Alpine |
| Way in | 80 and 443, for the proxy. Never 8770 |

## 2. First start

```bash
git clone https://github.com/<org>/gh-action-checker.git /srv/gh-action-checker
```
```bash
cd /srv/gh-action-checker && make env && chmod 600 docker/.env
```

Open `docker/.env` and set at least `ALLOWED_HOSTS` ([Settings](#4-settings)). Then build and start:

```bash
make up
```

**Check:** this answers with `"ok":true`. The history of the repos fills in over the next minutes.

```bash
curl -s http://127.0.0.1:8770/api/health/ready
```

## 3. Name, HTTPS and login

The app has no login and listens on the server's loopback only. A proxy in front gives it a name, a certificate and a
password. The name must be in `docker/.env`, else the app answers `400 Invalid host header`:

```
ALLOWED_HOSTS=checker.example.com
```

**Caddy** gets and renews the certificate by itself. `caddy hash-password` makes the hash. `/etc/caddy/Caddyfile`:

```
checker.example.com {
	basic_auth {
		viewer <the hash>
	}
	reverse_proxy 127.0.0.1:8770
}
```

**nginx**, with a certificate you already have:

```nginx
server {
    listen 443 ssl;
    server_name checker.example.com;
    ssl_certificate     /etc/letsencrypt/live/checker.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/checker.example.com/privkey.pem;

    auth_basic           "Checker";
    auth_basic_user_file /etc/nginx/checker.htpasswd;

    location / {
        proxy_pass http://127.0.0.1:8770;
        proxy_set_header Host $host;
        proxy_read_timeout 60s;
    }
}
```

Over HTTPS a browser offers to install the site as an app, with its own window and icon; its name is `APP_NAME`. Without
HTTPS only `127.0.0.1` can be installed. With the server or the network gone, the app opens and says which of the two it is.

`Host $host` matters: the app compares it with `ALLOWED_HOSTS`. An office network or a VPN in place of the password works
too: leave the login lines out and let the proxy accept only those addresses.

## 4. Settings

All of them live in `docker/.env`. After a change: `make up`. The app's API page lists what is in force; of the token and
the Redis address it says only that they are there.

### The container

| Name | Default | What it does, and when to change it |
|---|---|---|
| `COMPOSE_PROJECT_NAME` | `gh-action-checker` | name of the project and its volumes; for two copies on one machine |
| `SITE_IMAGE` | `gh-action-checker:local` | name of the built image; to keep an older one |
| `DEV_PORT`, `DEV_SITE_MEM_LIMIT`, `DEV_SITE_CPUS`, `DEV_PAGES_MEM_LIMIT`, `DEV_PAGES_CPUS` | `8772`, `256m`, `1.0`, `768m`, `1.5` | only for `make dev` |
| `SITE_PORT` | `8770` | port on the loopback; when it is taken |
| `TZ` | `UTC` | time zone of the log and of its midnight |
| `SITE_CPUS` | `0.5` | share of a processor; `1.0` for more than 60 learners |
| `SITE_MEM_LIMIT` | `192m` | memory without swap; `384m` for more than 60 learners |
| `SITE_PIDS_LIMIT` | `64` | most processes and threads |
| `COMPOSE_PROFILES` | empty | `redis` starts the Redis container |

### The site

| Name | Default | What it does, and when to change it |
|---|---|---|
| `ALLOWED_HOSTS` | empty | names people open the site by, with commas; always behind a proxy |
| `APP_NAME` | from `site.yml` | name in the header and the browser tab |
| `HIDDEN` | `person,branch,commit,date` | what a new reader does not see; fewer of them with commas between, or `off` for nothing. Each reader changes it in the settings of the header, and it hides on the screen only: the API answers as before |
| `API_DOCS` | `on` | the API page, its files for other tools and `/api/openapi.json`; `off` when readers do not need them |
| `AUTO_SYNC` | `off` | `on` reads the repos by the clock and lets every page look by itself; `off` waits until a reader turns **Sync** on or presses the button |
| `REFRESH_SECONDS` | `60` | wait before **Read the repos again** works once more |
| `PAGE_CHECK_SECONDS` | `30` | how often an open page looks for new data while Sync is on |
| `PAGE_CHECK_CHOICES` | `30,60,300,900` | what the Sync menu offers |
| `PAGE_SECONDS` | `30` | how long a page waits for an answer; more on a slow line |
| `PAGE_RETRIES` | `2` | more tries before a page says the server is away |

### Git history and code host

| Name | Default | What it does, and when to change it |
|---|---|---|
| `ACTIVITY` | `on` | the learners' git history; `off` leaves out the pages made from it |
| `ACTIVITY_MINUTES` | `30` | time between two reads while Sync is on |
| `GIT_SECONDS` | `120` | longest time for one git command; more for large repos |
| `GIT_RETRIES` | `1` | more tries after a failed fetch |
| `REPO_CACHE_MB` | `12` | looked-up code and history in memory; raise with `SITE_MEM_LIMIT` |
| `CODE_HOST` | `github` | where the repos live, a key of `codes/backend/resources/config/hosts.yml` |
| `CODE_HOST_READ` | `on` | runs, pull requests and issues; `off` leaves them out |
| `CODE_HOST_TOKEN` | empty | **secret**; needed for job logs, and it raises GitHub's limit from 60 questions an hour to 5,000. Public read access is enough |
| `CODE_HOST_MINUTES` | `360` | time before a repo is asked about again; fewer only with a token |
| `CODE_HOST_SECONDS` | `15` | longest wait for one answer |
| `CODE_HOST_RETRIES` | `2` | more tries after a failure |
| `CODE_HOST_WAIT` | `2` | seconds before the second try; each later wait doubles |
| `CODE_HOST_KEEP` | `15` | questions of the hourly limit left for the readers' browsers |
| `CODE_HOST_MOST` | `100` | newest runs, pull requests and issues read from each repo, 10 to 100 |
| `CODE_HOST_LIVE_SECONDS` | `15` | time between two looks at a run that is going on; at least 60 without a token |
| `RUN_CACHE_MB` | `6` | jobs and logs in memory |

### What the site keeps

| Name | Default | What it does, and when to change it |
|---|---|---|
| `CACHE_STORE` | `file` | the driver, see below |
| `REDIS_URL` | empty | address of Redis; **secret** when it holds a password |
| `REDIS_MEM_LIMIT`, `REDIS_DATA_MB`, `REDIS_CPUS` | `96m`, `48`, `0.25` | memory of the Redis container, how much of it may be data, and its share of a processor |
| `REDIS_IMAGE` | pinned by digest | another image for the Redis container |
| `DISK_FREE_MB` | `200` | with less left the health check calls the disk full |

| Driver | Keeps | Take it when |
|---|---|---|
| `file` | one file for each answer, in the volume | always, unless there is a reason |
| `sqlite` | one file for everything, in the volume | many small files are a trouble |
| `redis` | outside the site | a Redis is there already |
| `memory` | nothing after a restart | for a try |

Redis beside the site, with no port open to anyone else:

```
COMPOSE_PROFILES=redis
CACHE_STORE=redis
REDIS_URL=redis://redis:6379/0
```

When the store does not answer, the site goes on without it and only gets slower. The copies of the git history always stay
in the volume.

### The log

| Name | Default | What it does, and when to change it |
|---|---|---|
| `LOG_CHANNEL` | `stderr` | the driver, or several with commas: `stderr,file` |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warning` or `error` |
| `LOG_FORM` | `text` | `json` for a log tool |
| `LOG_SLOW_MS` | `1000` | an answer that takes longer is written as slow |
| `LOG_DAYS` | `7` | days the older files of the `file` channel stay |
| `LOG_SYSLOG` | empty | `host:port` for the `syslog` channel, over UDP; needed in a container |

| Driver | Goes to | Read it with |
|---|---|---|
| `stderr` | Docker's own log, three files of 10 MB | `make logs` |
| `file` | `/data/activity/logs/site.log` in the volume, a new one each midnight | `cd docker && docker compose exec site tail -f /data/activity/logs/site.log` |
| `syslog` | another machine | that machine. A lost line is not noticed |
| `off` | nowhere | |

### Without Docker only

`make api` runs the site on `127.0.0.1:8771` with the same file. It also reads these; the container sets its own.

| Name | Default | What it does |
|---|---|---|
| `SYNC` | `on` | the Sync button; always off in the container, where the repo is read-only |
| `SYNC_SECONDS` | `300` | longest time for one step of a sync |
| `SYNC_MINUTES` | `0` | a sync by the clock; `0` is only by the button |
| `ACTIVITY_DIR` | `codes/backend/storage/activity` | folder of the git copies |
| `CACHE_DIR` | beside the git copies | folder of the `file` and `sqlite` drivers |
| `LOG_FILE` | `codes/backend/storage/logs/site.log` | file of the `file` channel |

`HOST` and `PORT` are set by `docker-compose.yml` and the Makefile. Leave them out of `docker/.env`.

## 5. New marks by themselves

A check run commits its results to `main`. The container reads `config/`, `modules/`, `starter/` and the workflows from this
folder, so a `git pull` is enough: open pages show the new marks at their next look, with no restart. `crontab -e`, as the
user who owns the folder:

```
*/10 * * * * cd /srv/gh-action-checker && git pull --ff-only --quiet
```

If someone changed a file on the server, the pull stops and cron mails the reason. Commits, branches, runs and logs do not
wait for this: the app asks for those itself.

## 6. A new version, and going back

| Do | With |
|---|---|
| Update, after a change under `codes/`, `scripts/` or `docker/` | `git pull --ff-only && make up` |
| Go back to a commit that worked | `git switch --detach <commit> && make up` |
| Return to the newest | `git switch main && git pull --ff-only && make up` |

The old container serves until the new image is built, then the site is away for a few seconds. Open pages say so and come
back by themselves. After an update compare `docker/.env.example` with your `docker/.env`: a new setting works with its
default until you add it. While the folder is on a single commit the cron line fails and changes nothing.

## 7. Health and log

| Address | Says | Use it for |
|---|---|---|
| `/api/health/live` | 200 while the program runs; looks at nothing | "is it running" |
| `/api/health/ready` | 200 when the pages and the results can be shown, else 503 | the uptime monitor, the proxy; Docker asks it every 30 seconds |
| `/api/health` | the same codes, with every part: pages, files, history, code host, store, log, disk, git | finding what is broken |

A part that is not needed to show the marks never makes the answer 503. Behind the login, ask from the server itself or let
the proxy leave out these addresses.

Each line of the log says when, who, what, where, why and the number of the question. That number is also in the answer's
`X-Request-ID` header, and a page shows it when the server failed, so it can be looked up:

```bash
cd docker && docker compose logs site | grep <number>
```

Docker starts the container again after a crash or a reboot, not when it is only `unhealthy`.

## 8. What the containers may use

These are the containers of `make up`. `make dev` is for work on the code and never for a server.

| | Site | Redis, if chosen |
|---|---|---|
| Memory, no swap | 192 MB | 96 MB, 48 MB of it for data |
| CPU | 0.5 | 0.25 |
| Processes | 64 | 32 |
| Open files | 4096 | 4096 |
| User | 10001, not root | 999, not root |
| Files | read-only root, repo read-only, 16 MB `/tmp`, one volume | read-only root, one volume |
| Port | 127.0.0.1 only | none |

`docker stats` shows what they use now.

## 9. Backup

Only `docker/.env`. Marks, briefs and settings are in git, and the volume holds copies that the app makes again. The files of
the `file` log channel are in the volume too: copy them first if you need them. To start with empty volumes:

```bash
cd docker && docker compose down --volumes && docker compose up -d
```

## 10. When something is broken

Look at `/api/health` first, then `make logs`.

| You see | Why | Do |
|---|---|---|
| `400 Invalid host header` | the name is not in `ALLOWED_HOSTS`, or the proxy sends another `Host` | add the name, `make up` |
| **Read the repos again** answers 403 | the proxy changes `Origin`, or the page is open under another name | open the site by a name in `ALLOWED_HOSTS` |
| `502` from the proxy | the container is down or still starting | `docker ps`, then `make logs` |
| `503` and `files` is down | the container cannot read `modules/`; it runs as user 10001 | `chmod -R o+rX config modules starter .github` |
| `503` and `pages` is down | the image has no built pages | `make up`, and read what the build says |
| Marks are old | the pull stopped | run `git pull --ff-only` by hand and read what it says |
| One card says it could not be shown, the rest is fine | that part broke; its reason is in the log | press its retry button, then look for `a part of a page broke` in the log |
| The page shows a number after an error | a question broke on the server | look for the number in the log |
| "will not answer more questions this hour" | the code host's hourly limit | wait, or set `CODE_HOST_TOKEN` |
| A run opens, but its log asks for a token | GitHub gives logs only with one | set `CODE_HOST_TOKEN`, `make up` |
| Git and AI pages are empty | the first read is not over, or there is no way out to the code host | wait a few minutes, then `make logs` |
| `store` is down | Redis does not answer, or the volume cannot be written | check `REDIS_URL` and `COMPOSE_PROFILES`, or go back to `CACHE_STORE=file` |
| `log` is down | a channel does not open or write | read the kind of error beside it; the other channels go on |
| `disk` is down | less room than `DISK_FREE_MB` | `docker system df`, then `docker image prune` |
| The container restarts again and again | too little memory for this many learners | raise `SITE_MEM_LIMIT` |
| A changed setting does nothing | the container still has the old one, or the value is wrong | `make up`; the log names a wrong choice |
| `make api` says `command not found` about `docker/.env` | a value with a space | put it in quotes |

## 11. Before you share the address

- [ ] `curl -s -o /dev/null -w '%{http_code}\n' https://checker.example.com` says 401, and 200 with `-u viewer`.
- [ ] From another machine, `http://<server>:8770` does not answer.
- [ ] `docker/.env` is readable by its owner only, and `git status` does not list it.
- [ ] `API_DOCS=off`, unless the readers need the API.
- [ ] The cron line pulled once: `git log -1` shows the newest commit.
- [ ] The pages show names and pictures from the learners' public repos. Give the address to people who may see them.

What the container may and may not do is in [SECURITY.md](SECURITY.md). How the app is built is in
[ARCHITECTURE.md](ARCHITECTURE.md#the-results-app).
