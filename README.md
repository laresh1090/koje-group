# Koje Group Website

The official website and admin platform for **Koje Group**: a fashion brand, events organiser and community initiative based in Nigeria.

Live site: [kojegroup.com](https://www.kojegroup.com)

It combines several businesses in one codebase:

- **Koje Essentials:** a ready-to-wear online shop with cart, wish list, checkout, discounts, delivery zones and order tracking.
- **Koje Originals:** made-to-measure outfits, with a guided measurement form and bulk / uniform requests.
- **Events:** public event pages, registration, check-in, pop-up vendor applications and stall payments.
- **Initiative:** donations, volunteer and partner sign-ups, and supporter questionnaires.
- **Admin dashboard:** manage products, orders, events, registrations, vendors, donations, forms and email campaigns.

## Tech stack

| Part | Technology |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Bootstrap 5 |
| Backend API | Laravel 12 (PHP 8.2+), MySQL |
| Auth | Laravel Sanctum bearer tokens |
| Payments | Paystack (behind a swappable gateway interface) |
| Email | Queued Laravel mail with a custom branded theme; Resend in production |
| CI | GitHub Actions: lint, type-check and build (frontend); code style and test suite (backend) |

## How it is built

```
.
├── frontend/   Next.js app: public site, shop and admin dashboard
├── backend/    Laravel JSON API: data, payments, email, scheduled jobs
├── dev.sh      Start the whole local stack (macOS / Linux)
└── dev.ps1     Start the whole local stack (Windows)
```

The frontend and backend are **two separate apps** that talk only through a JSON API. They are deployed separately.

Some parts worth a look:

- **Email system** ([backend/app/Services/ScheduleResolver.php](backend/app/Services/ScheduleResolver.php), [backend/app/Jobs/SendCampaign.php](backend/app/Jobs/SendCampaign.php)): automatic reminder and thank-you emails for every event registration, with timing set per event or globally. Sending is safe to run twice: each email is recorded before it is sent, so two workers can never send the same one.
- **Broadcast campaigns:** admins write an email in a rich text editor, preview the exact final email, and send it to newsletter subscribers or an uploaded CSV / Excel list.
- **Payments** ([backend/app/Services/Payments/](backend/app/Services/Payments/)): a gateway interface with a Paystack implementation. The provider's webhook, not the browser, is the source of truth for whether a payment went through.
- **Shop pricing** ([backend/app/Services/EssentialsCartPricer.php](backend/app/Services/EssentialsCartPricer.php)): prices, discounts and delivery are worked out on the server, so the browser can't change what a customer pays.
- **Rate limiting:** public forms, logins and payment checks each have their own limits.
- **API client** ([frontend/utils/api.ts](frontend/utils/api.ts)): one typed client that mirrors the Laravel routes.

## Running it locally

**You need:** PHP 8.2+, Composer, Node.js 20+, MySQL. Optionally [MailHog](https://github.com/mailhog/MailHog) to catch emails locally.

### 1. Backend API

```bash
cd backend
composer install
cp .env.example .env          # then set your database name, user and password
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve --port=1000
```

In a second terminal, start the queue worker (emails are sent from the queue):

```bash
cd backend
php artisan queue:work
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local    # points at http://localhost:1000/api by default
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Shortcut:** once both are installed, `./dev.sh` (or `.\dev.ps1` on Windows) starts the API, queue worker and frontend together.

## Tests and checks

```bash
cd backend && php artisan test     # backend test suite (uses an in-memory SQLite database)
cd frontend && npm run lint        # frontend lint
cd frontend && npx tsc --noEmit    # frontend type-check
```

Both run automatically on every push through GitHub Actions.

## Production notes

- `NEXT_PUBLIC_API_URL` is baked in when the frontend builds. The build stops on purpose if it is missing or points at localhost.
- Production needs a running `queue:work` process and a `schedule:run` cron job every minute. Without them, no emails go out.
- `FRONTEND_URL` on the backend controls which site may call the API (CORS). It must point at the website, not the API.
