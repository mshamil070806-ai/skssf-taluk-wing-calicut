# SKSSF Taluk Wing Calicut — AREA CONNECT

Full-stack MERN portal for committee management, project reporting with photos/videos/PDFs, Admin marking, public voting, live rank board, and installable mobile PWA.

## Local Development

```bash
npm run install:all
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000` (auto-uses embedded MongoDB when `MONGO_URI` is empty)

## Production Build

```bash
npm run build
npm start
```

## Hosting from GitHub

### Option 1: Full-Stack Live App (Recommended — Render / Railway / Fly.io)

Because this app uses Express (`/api`), MongoDB, authentication, and file uploads (`/uploads`), **GitHub Pages alone cannot run the backend**.

1. Push this repository to GitHub:
   ```bash
   git config user.name "Your Name"
   git config user.email "you@example.com"
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Connect the GitHub repository on **Render** (`render.yaml` is included).
3. Configure environment variables on the host:
   - `NODE_ENV=production`
   - `JWT_SECRET` (strong random secret)
   - `MONGO_URI` (MongoDB Atlas connection string — required on ephemeral cloud disks)
   - `CLIENT_ORIGIN` (your live HTTPS URL)
   - `INITIAL_ADMIN_PASSWORD` (set before first boot; defaults in dev only)

### Option 2: Static Frontend Preview (GitHub Pages)

`.github/workflows/deploy-pages.yml` builds and publishes `dist/` via GitHub Actions when you enable **Settings → Pages → Source: GitHub Actions**.

> **Note:** On GitHub Pages, only the static UI loads — API endpoints (`/api/*`), login, MongoDB, and uploads require a backend host (Option 1). Also, project subpath deployments (`username.github.io/<repo>/`) require adjusting root-relative asset paths (`/images/...`, `/icons/...`) or serving on a custom root domain.
