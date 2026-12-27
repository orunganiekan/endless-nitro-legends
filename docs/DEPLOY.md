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

Then open the repo's Actions tab, pick "Build and deploy", and press "Run workflow" to try it.

## Local development

```sh
npm ci
npm run dev        # play it locally
npm run typecheck
npm run build      # writes dist/
```

## What is not moved yet

The high score board is still stored by GoodBuild's data service. Without it the board works only
inside each visitor's own browser. Phone wallets through WalletConnect also need GoodBuild's module
or our own. MiniPay and browser wallets work as they are.
