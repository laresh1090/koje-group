# Koje Group: Backend API

The Laravel 12 JSON API behind the Koje Group website: data, auth, payments, email and scheduled jobs.

See the [main README](../README.md) for the overview and setup.

```bash
composer install
cp .env.example .env && php artisan key:generate
php artisan migrate --seed
php artisan serve --port=1000
php artisan queue:work         # emails are sent from the queue
php artisan test               # test suite
./vendor/bin/pint              # code formatter
```

## Layout

- `routes/api.php`: every API route, grouped and commented
- `app/Http/Controllers/Api/`: request handling
- `app/Services/`: business logic (pricing, payments, email scheduling, vendor workflow)
- `app/Console/Commands/`: scheduled jobs (event reminders, campaigns, unpaid order clean-up)
- `resources/views/vendor/mail/`: the custom branded email theme
- `tests/Feature/`: feature tests (in-memory SQLite)
