# Deploying Neon Drift to the VPS

Every push to `main` runs `.github/workflows/deploy.yml`. It typechecks, builds the game, and copies
the `dist/` folder to the server. Until the secrets below exist, the workflow still builds but skips
the copy, so nothing breaks.

## One-time setup on the server (whoever runs the VPS)

1. **A folder for the game**, owned by a deploy user:
   ```sh
   sudo adduser --disabled-password --gecos "" deploy
   sudo mkdir -p /var/www/neon-drift
   sudo chown deploy:deploy /var/www/neon-drift
   ```
2. **A key for GitHub to log in with.** On any computer:
   ```sh
   ssh-keygen -t ed25519 -f neon-drift-deploy -N "" -C "neon-drift-github"
   ```
   Put the contents of `neon-drift-deploy.pub` into `/home/deploy/.ssh/authorized_keys` on the server
   (folder mode 700, file mode 600, owned by `deploy`). The private file `neon-drift-deploy` goes only
   into the GitHub secret below. Never commit it or paste it in chat.
3. **The web server** (nginx shown). Point a domain or subdomain at the VPS, then:
   ```nginx
   server {
     server_name play.example.com;
     root /var/www/neon-drift;
     index index.html;
     location / { try_files $uri $uri/ /index.html; }
     location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
   }
   ```
   Then get HTTPS with `sudo certbot --nginx -d play.example.com`.
4. **The server's host key**, so GitHub can check it is talking to the right machine:
   ```sh
   ssh-keyscan -p 22 your.server.ip
   ```

## The backend (high score board)

The board runs on our own small server, `server/index.mjs`. It needs **Node 22.13 or newer** on the VPS and
no other packages. It listens on `127.0.0.1:8787` only, and nginx passes `/api` to it.

1. **A folder for it and one for its data:**
   ```sh
   sudo mkdir -p /opt/neon-drift-api /var/lib/neon-drift
   sudo chown deploy:deploy /opt/neon-drift-api
   sudo chown deploy:deploy /var/lib/neon-drift
   ```
2. **A service** in `/etc/systemd/system/neon-drift-api.service`:
   ```ini
   [Unit]
   Description=Neon Drift API
   After=network.target

   [Service]
   User=deploy
   WorkingDirectory=/opt/neon-drift-api
   Environment=PORT=8787
   Environment=DATA_DIR=/var/lib/neon-drift
   ExecStart=/usr/bin/node /opt/neon-drift-api/index.mjs
   Restart=always

   [Install]
   WantedBy=multi-user.target
   ```
   Then `sudo systemctl daemon-reload && sudo systemctl enable neon-drift-api`.
   The scores live in `/var/lib/neon-drift`, so **back that folder up**. The first start creates the signing secret there too.
3. **Let the deploy user restart only this service**, in `/etc/sudoers.d/neon-drift`:
   ```
   deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart neon-drift-api
   ```
4. **Add to the nginx `server` block**, above `location /`:
   ```nginx
   location /api/ {
     proxy_pass http://127.0.0.1:8787;
     proxy_set_header X-Real-IP $remote_addr;
   }
   ```
   Reload nginx (`sudo nginx -s reload`). `X-Real-IP` is how the server tells players apart for its rate limits.
5. Add the `VPS_API_PATH` secret below, set to `/opt/neon-drift-api`.

The first deploy copies the server files, but the service can only start once they are there. So after the first
run, do `sudo systemctl start neon-drift-api` once. You can check it with `curl http://127.0.0.1:8787/api/health`.

## One-time setup on GitHub

Repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value |
| --- | --- |
| `VPS_HOST` | the server's IP or hostname |
| `VPS_USER` | `deploy` |
| `VPS_PORT` | SSH port (optional, defaults to 22) |
| `VPS_PATH` | `/var/www/neon-drift` |
| `VPS_SSH_KEY` | the full contents of the private key file |
| `VPS_KNOWN_HOSTS` | the output of the `ssh-keyscan` command |
| `VPS_API_PATH` | `/opt/neon-drift-api` (the backend folder; leave unset to deploy only the game) |

Then open the repo's Actions tab, pick "Build and deploy", and press "Run workflow" to try it.

## Local development

```sh
npm ci
npm run dev        # play it locally
npm run typecheck
npm run build      # writes dist/
node server/index.mjs   # the backend, in a second terminal; `npm run dev` proxies /api to it
npm test           # the backend's tests
```

## How scores are checked

When a race starts, the game asks the server for a signed ticket. When the player posts, the server reads
how long ago the ticket was issued and refuses any score that run could not have earned (top speed, coin rate and
the multipliers are in `server/rules.mjs` and must be kept in step with the game). A ticket works once, and
posting is rate limited. This stops posting made-up scores. It does **not** stop someone who plays or
automates real runs, and it cannot yet confirm the level a player claims or tie a name to a wallet. Do not
attach cash prizes to the board until that is done.

## What is not moved yet

Phone wallets through WalletConnect need GoodBuild's module or our own. MiniPay and browser wallets work as they are.
