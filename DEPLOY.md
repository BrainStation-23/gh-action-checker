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

## What the server needs

| Need | How much |
|---|---|
| Linux with Docker Engine, the Compose plugin, `git` and `make` | any current release |
| Memory | 192 MB for the site, 96 MB more with Redis; never swap |
| CPU | half a core at most, a quarter more with Redis |
| Disk | 180 MB for the image and about 2 MB for each learner's history, and 25 MB for this repo's own; building needs 2 GB for a while |
| Way out | HTTPS to the code host; for the build also to Docker Hub, npm, PyPI and Alpine |
| Way in | 80 and 443, for the proxy. Never 8770 |

More than 60 learners need more: `SITE_MEM_LIMIT=384m` and `SITE_CPUS=1.0`. `docker stats` shows what the containers use now.

## First start

```bash
git clone https://github.com/<org>/gh-action-checker.git /srv/gh-action-checker
```
```bash
cd /srv/gh-action-checker && make env && chmod 600 docker/.env
```

Open `docker/.env` and set at least `ALLOWED_HOSTS` ([Settings](#settings)). Then build and start:

```bash
make up
```

**Check:** this answers with `"ok":true`. The history of the repos fills in over the next minutes.

```bash
curl -s http://127.0.0.1:8770/api/health/ready
```

## Name, HTTPS and login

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

`Host $host` matters: the app compares it with `ALLOWED_HOSTS`. An office network or a VPN in place of the password works
too: leave the login lines out and let the proxy accept only those addresses.

Over HTTPS a browser offers to install the site as an app, with its own window and icon.

## Settings

All of them live in `docker/.env`. [docker/.env.example](docker/.env.example) lists each one with its default, what it does and
when to change it. After a change: `make up`. The app's API page lists what is in force; of the secrets and the
Redis address it says only that they are there.

These are the ones a server most often needs:

| Name | Set it when |
|---|---|
| `ALLOWED_HOSTS` | always behind a proxy: the names people open the site by, with commas |
| `CODE_HOST_TOKEN` | job logs are wanted, or GitHub's 60 questions an hour are too few; with a token it is 5,000. **Secret**; public read access is enough |
| `TRAINER_KEY` | trainers want similar code and notes there: without a key that part is closed on a server. **Secret**; `openssl rand -hex 16` makes one |
| `ALERT_URL`, or `SMTP_URL` and `ALERT_MAIL` | a chat or a mailbox should hear of ended checks, fallen marks and near deadlines. **Secret**; `make alert` tries it |
| `AUTO_SYNC` | the server should read the repos by the clock, and not only when a reader asks: `on` |
| `API_DOCS` | readers do not need the API page: `off` |
| `TZ` | the log should not be in UTC |
| `SITE_MEM_LIMIT`, `SITE_CPUS` | there are more than 60 learners |
| `SITE_PORT`, `COMPOSE_PROJECT_NAME` | the port is taken, or two copies run on one machine |

### What the site keeps

`CACHE_STORE` is the driver of the search index and the code host's answers. The copies of the git history always stay in the
volume.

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

When the store does not answer, the site goes on without it and only gets slower.

### The log

`LOG_CHANNEL` is the driver, or several with commas: `stderr,file`.

| Driver | Goes to | Read it with |
|---|---|---|
| `stderr` | Docker's own log, three files of 10 MB | `make logs` |
| `file` | `/data/activity/logs/site.log` in the volume, a new one each midnight | `cd docker && docker compose exec site tail -f /data/activity/logs/site.log` |
| `syslog` | another machine, by `LOG_SYSLOG` | that machine. A lost line is not noticed |
| `off` | nowhere | |

`LOG_FORM=json`, the default, writes one JSON object a line for a program to read (Loki, Elastic, `jq`); `text` writes the same
for a person. What a line holds is under [Health and log](#health-and-log).

## New marks by themselves

A check run commits its results to `main`. The container reads `config/`, `modules/`, `starter/` and the workflows from this
folder, so a `git pull` is enough: open pages show the new marks at their next look, with no restart. `crontab -e`, as the
user who owns the folder:

```
*/10 * * * * cd /srv/gh-action-checker && git pull --ff-only --quiet
```

If someone changed a file on the server, the pull stops and cron mails the reason. Commits, branches, runs and logs do not
wait for this: the app asks for those itself, when a reader does or by the clock (`AUTO_SYNC`).

## A new version, and going back

| Do | With |
|---|---|
| Update, after a change under `codes/`, `scripts/` or `docker/` | `git pull --ff-only && make up` |
| Go back to a commit that worked | `git switch --detach <commit> && make up` |
| Return to the newest | `git switch main && git pull --ff-only && make up` |

The old container serves until the new image is built, then the site is away for a few seconds. Open pages say so and come
back by themselves. After an update compare `docker/.env.example` with your `docker/.env`: a new setting works with its
default until you add it. While the folder is on a single commit the cron line fails and changes nothing.

`make dev` is for work on the code, never for a server.

## Health and log

| Address | Says | Use it for |
|---|---|---|
| `/api/health/live` | 200 while the program runs; looks at nothing | "is it running" |
| `/api/health/ready` | 200 when the pages and the results can be shown, else 503 | the uptime monitor, the proxy; Docker asks it every 30 seconds |
| `/api/health` | the same codes, with every part: pages, files, history, code host, store, log, disk, git | finding what is broken |

A part that is not needed to show the marks never makes the answer 503. Behind the login, ask from the server itself or let
the proxy leave out these addresses.

Every line answers the same five questions, whether the server or a reader's browser wrote it:

| Field | Holds |
|---|---|
| `who` | the part of the app, or `browser` |
| `what` | `outcome`, `status`, `error` |
| `where` | the service, the address without ids, the page, the card, the file |
| `when` | `took_ms`; the time itself is `time` |
| `why` | the reason, and a hint what to do |
| `request_id` | the number of the question |

The page makes the number and sends it as `X-Request-ID`; the server writes it into its lines and sends it back. A card that
could not be shown shows it, so one number finds what the browser saw and what the server did:

```bash
cd docker && docker compose logs site | grep <number>
```

All that failed, with the reason:

```bash
cd docker && docker compose logs --no-log-prefix site | jq -c 'select(.what.outcome == "failed") | {time, msg, where, why, request_id}'
```

A part of an answer that breaks costs only itself: the page shows the rest, and one card says what is missing. What the app did
not plan for is answered with 503 and its number, never with a bare 500. How long a page waits for an answer and how often it
asks again: `PAGE_SECONDS`, `PAGE_RETRIES`, `PAGE_WAIT_MS`.

Docker starts the container again after a crash or a reboot, not when it is only `unhealthy`.

## Backup

`docker/.env`, and the notes of the trainers if they write any. Marks, briefs and settings are in git, and the rest of the
volume is copies that the app makes again. A copy of the notes, and back:

```bash
cd docker && docker compose exec -T site cat /data/activity/trainer/notes.json > notes.json
```

```bash
cd docker && docker compose exec -T site sh -c 'umask 077 && mkdir -p /data/activity/trainer && cat > /data/activity/trainer/notes.json' < notes.json
```

Keep that file out of git: it is about people. The next command empties the volumes. **It deletes the notes for good**, and the
files of the `file` log channel: copy them first.

```bash
cd docker && docker compose down --volumes && docker compose up -d
```

## When something is broken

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
| A card shows a number | its question failed | look for the number in the log |
| "will not answer more questions this hour" | the code host's hourly limit | wait, or set `CODE_HOST_TOKEN` |
| A run opens, but its log asks for a token | GitHub gives logs only with one | set `CODE_HOST_TOKEN`, `make up` |
| Git and AI pages are empty | the first read is not over, or there is no way out to the code host | wait a few minutes, then `make logs` |
| `store` is down | Redis does not answer, or the volume cannot be written | check `REDIS_URL` and `COMPOSE_PROFILES`, or go back to `CACHE_STORE=file` |
| `log` is down | a channel does not open or write | read the kind of error beside it; the other channels go on |
| `disk` is down | less room than `DISK_FREE_MB` | `docker system df`, then `docker image prune` |
| The container restarts again and again | too little memory for this many learners | raise `SITE_MEM_LIMIT` |
| A changed setting does nothing | the container still has the old one, or the value is wrong | `make up`; the log names a wrong choice |
| `make api` says `command not found` about `docker/.env` | a value with a space | put it in quotes |

## Before you share the address

- [ ] `curl -s -o /dev/null -w '%{http_code}\n' https://checker.example.com` says 401, and 200 with `-u viewer`.
- [ ] From another machine, `http://<server>:8770` does not answer.
- [ ] `docker/.env` is readable by its owner only, and `git status` does not list it.
- [ ] `API_DOCS=off`, unless the readers need the API.
- [ ] The cron line pulled once: `git log -1` shows the newest commit.
- [ ] The pages show names and pictures from the learners' public repos. Give the address to people who may see them.

What the container may and may not do is in [SECURITY.md](SECURITY.md). How the app is built is in
[ARCHITECTURE.md](ARCHITECTURE.md#the-results-app).
