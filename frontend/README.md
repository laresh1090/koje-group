# Koje Group: Frontend

The Next.js 16 / React 19 app for the public site, the Koje Essentials and Koje Originals shops, and the admin dashboard.

See the [main README](../README.md) for the overview and setup.

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL, defaults to http://localhost:1000/api
npm run dev                  # http://localhost:3000
npm run lint
```

## Layout

- `app/(koje-group)/`: public pages (home, shops, events, donate, vendors…)
- `app/(koje-initiative)/`: the community initiative site
- `app/admin/`: admin dashboard (signed-in admins only; the API enforces access)
- `app/vendor/`: dashboard for pop-up vendors
- `components/`: split by audience: `guest/`, `admin/`, `layout/`, `providers/`
- `utils/api.ts`: typed API client that mirrors the backend routes
