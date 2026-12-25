# MakeConvert

Convert video, audio, images and documents. Part of the Make family.

- `web/`: React + Vite + Tailwind v4 site, Firebase Hosting site `makeconvert`, project `makebytechd`
- `server/`: Express API on Render (Docker) with ffmpeg, LibreOffice, pandoc, poppler, pdf2docx, Pillow
- `server/formats.json`: the one list of supported conversions, used by both

## First-time setup

1. Create an empty GitHub repo `makeconvert`, then in this folder:
   `git init -b main && git add -A && git commit -m "MakeConvert v1" && git remote add origin https://github.com/techjrdhairya/makeconvert.git && git push -u origin main`
2. Render: New > Blueprint > choose the repo. When asked for `FIREBASE_SERVICE_ACCOUNT`, paste the key JSON of
   `makebytechd` (optional: only used to sync history). The first Docker build takes several minutes.
3. Check `https://makeconvert-api.onrender.com/api/health`. If Render gave another address, edit `web/.env.production`.
4. Firebase (once): `firebase hosting:sites:create makeconvert --project makebytechd`
   If that name is taken, use another in `firebase.json` and add the new address to `ALLOWED_ORIGINS` on Render.
5. `npm run install:all && npm run deploy:web`
6. Firebase console > Authentication > Settings > Authorized domains: add `makeconvert.web.app`.

## Later updates
`git add -A && git commit -m "msg" && git push && npm run deploy:web`

## Notes
- This repo deploys Hosting only. It never deploys Firestore rules, so other Make apps are not affected.
- History is stored by the server in `mcUsers/{uid}/history`.
- Limits: 50 MB for guests, 150 MB signed in (`MAX_MB_GUEST`, `MAX_MB_USER`), files deleted after 30 minutes (`JOB_TTL_MIN`).
- Render free: sleeps when idle, small CPU and 512 MB RAM. Video re-encoding is slow and very large files can fail.
  750 instance hours a month are shared by all your free services.
- pdf2docx uses PyMuPDF, which is AGPL licensed: keep this repo public or check the licence.

## Local run
`cd server && pip install -r requirements.txt && npm install && npm start` (needs ffmpeg, LibreOffice, pandoc, poppler),
then `cd web && npm run dev`.
