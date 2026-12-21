# Virtual Shopping City

The React and Three.js client, Node multiplayer service and shared game rules live in `frontend/`. Keep `blender/` next to it. The game imports the checked-in GLBs directly. Blender and Podman are only needed to regenerate assets. See [Blender setup](blender/README.md).

## First run on Windows

Extract the full archive to a new folder. Open PowerShell in the directory containing this README. Install Node.js 24 LTS and Git if needed.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd start
```

Visit http://localhost:4173. Stop with Ctrl+C. Use `npm.cmd run dev` for local editing. Restart the server after changing server code.

## First push from a personal laptop

Only transfer and publish material you have permission to share. Review the player photos in `frontend/src/assets/`. A deployed site makes its game assets publicly downloadable even with a private repository.

1. Sign in to your personal GitHub account and create an empty **private** repository named **VirtualShoppingCity**. Leave the initial README, license and gitignore unchecked.
2. From the extracted project root, use the commands below. Replace the three placeholders. Copy the exact no-reply address shown in your GitHub account's email settings. The identity settings apply to this repository only.

```powershell
git init -b main
git config --local user.name "YOUR PERSONAL NAME"
git config --local user.email "YOUR GITHUB NO-REPLY EMAIL"
git var GIT_AUTHOR_IDENT
git var GIT_COMMITTER_IDENT
git add .
git status --short
```

3. Check both identities and the file list before committing. Do not include passwords, logs, credentials or private certificates.

```powershell
git commit -m "Initial Virtual Shopping City release"
git remote add origin https://github.com/YOUR-USERNAME/VirtualShoppingCity.git
git push -u origin main
```

Verify the **City checks** workflow under GitHub Actions. The workflow installs locked dependencies, runs tests, builds the Netlify site and tests the room endpoints locally.

## Connect the existing services

**Render first.** If you want to retain the existing server URL, connect the existing web service to this private repository and branch `main`. Grant access only to this repository. Use the following service settings. If changing the connected repository is unavailable, create a replacement service using `render.yaml` and update the frontend URL below. Do not create a second service just to apply the Blueprint.

| Render setting | Value |
|---|---|
| Root directory | `frontend` |
| Build | `npm ci` |
| Start | `npm run start:render` |
| Health check | `/` |
| Node version | `24` |
| Auto deploy | After CI Checks Pass |
| CITY_ORIGIN | `https://venkat-shopping-city.netlify.app,https://venkat-shopping-city.venkatldandi.workers.dev` |
| CITY_CINEMA_HOST_CODE | Set a fresh private value in Render only |

Use a single instance. Rooms live in memory and restart on deployment. Keep the cinema host code out of Git, Netlify and client code. Check your deployed server from `frontend/` with `node scripts/check-room-server.mjs`. For a replacement server, append its HTTPS URL and the Netlify origin as two arguments. Expect three HTTP 200 responses.

**Netlify.** Link your existing site to the same repository, production branch `main`. The root `netlify.toml` sets base `frontend`, build `npm run build:netlify` and publish `dist`. Set the public build variable `CITY_SERVER_URL` only if the Render URL differs from `https://virtual-city-server.onrender.com`. Add any changed site origin to Render's `CITY_ORIGIN`. Check a room with two browsers after deployment.

For future updates, push a branch, check the tests and merge to main. Netlify and Render deploy independently. For coordinated changes, deploy the compatible server first. Netlify does not wait for GitHub checks just because a workflow exists.

## Manual builds

From `frontend/`, `npm.cmd run package:city` refreshes `city-upload/netlify`, `city-upload/cloudflare` and `city-upload/render`. These generated folders stay out of Git. Set `CITY_SERVER_URL` for a replacement public server. Local verification uses `npm.cmd run build:netlify` then `npm.cmd run check:deployment`. Run `npm.cmd run build` again before local multiplayer play to restore the same-origin configuration.
