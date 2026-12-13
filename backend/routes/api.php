<?php

use App\Http\Controllers\Api\Admin\AdminCampaignController;
use App\Http\Controllers\Api\Admin\AdminCheckInController;
use App\Http\Controllers\Api\Admin\AdminDonationAccountController;
use App\Http\Controllers\Api\Admin\AdminDonationController;
use App\Http\Controllers\Api\Admin\AdminEssentialsCategoryController;
use App\Http\Controllers\Api\Admin\AdminEssentialsDashboardController;
use App\Http\Controllers\Api\Admin\AdminEssentialsDeliveryController;
use App\Http\Controllers\Api\Admin\AdminEssentialsDiscountController;
use App\Http\Controllers\Api\Admin\AdminEssentialsOrderController;
use App\Http\Controllers\Api\Admin\AdminEssentialsProductController;
use App\Http\Controllers\Api\Admin\AdminEssentialsSettingsController;
use App\Http\Controllers\Api\Admin\AdminEventController;
use App\Http\Controllers\Api\Admin\AdminEventOverviewController;
use App\Http\Controllers\Api\Admin\AdminFormController;
use App\Http\Controllers\Api\Admin\AdminFormSubmissionController;
use App\Http\Controllers\Api\Admin\AdminOriginalsBulkRequestController;
use App\Http\Controllers\Api\Admin\AdminOriginalsCollectionController;
use App\Http\Controllers\Api\Admin\AdminOriginalsGuideController;
use App\Http\Controllers\Api\Admin\AdminOriginalsOrderController;
use App\Http\Controllers\Api\Admin\AdminOriginalsOutfitController;
use App\Http\Controllers\Api\Admin\AdminPaymentController;
use App\Http\Controllers\Api\Admin\AdminPopupVendorController;
use App\Http\Controllers\Api\Admin\AdminRegistrationController;
use App\Http\Controllers\Api\Admin\AdminStallTypeController;
use App\Http\Controllers\Api\Admin\AdminVendorApplicationController;
use App\Http\Controllers\Api\Admin\AdminVendorProfileController;
use App\Http\Controllers\Api\Admin\AdminVendorResourceController;
use App\Http\Controllers\Api\Admin\EmailScheduleSettingController;
use App\Http\Controllers\Api\Admin\EventScheduleController;
use App\Http\Controllers\Api\Admin\ImageUploadController;
use App\Http\Controllers\Api\Admin\MediaAssetController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\DonationPaymentController;
use App\Http\Controllers\Api\EssentialsCheckoutController;
use App\Http\Controllers\Api\EssentialsController;
use App\Http\Controllers\Api\EssentialsOrdersController;
use App\Http\Controllers\Api\EventDonationController;
use App\Http\Controllers\Api\EventRegistrationController;
use App\Http\Controllers\Api\FormController;
use App\Http\Controllers\Api\FormUploadController;
use App\Http\Controllers\Api\GeneralDonationController;
use App\Http\Controllers\Api\NewsletterController;
use App\Http\Controllers\Api\OriginalsBulkRequestController;
use App\Http\Controllers\Api\OriginalsController;
use App\Http\Controllers\Api\OriginalsOrderController;
use App\Http\Controllers\Api\PaymentWebhookController;
use App\Http\Controllers\Api\PopupVendorPaymentController;
use App\Http\Controllers\Api\PublicEventController;
use App\Http\Controllers\Api\PublicVendorController;
use App\Http\Controllers\Api\SupporterAccountController;
use App\Http\Controllers\Api\Vendor\VendorApplicationController;
use App\Http\Controllers\Api\Vendor\VendorPaymentController;
use App\Http\Controllers\Api\Vendor\VendorProfileController;
use App\Http\Controllers\Api\Vendor\VendorResourceController;
use App\Models\ContactMessage;
use App\Models\Event;
use App\Models\FormDefinition;
use App\Models\NewsletterSubscriber;
use App\Services\FormSubmissionHandler;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public routes
|--------------------------------------------------------------------------
*/
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:login');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

// Public event pages (auto-available once an event is published).
Route::get('/events', [PublicEventController::class, 'index']);
Route::get('/events/{event}', [PublicEventController::class, 'show']);

// Koje Essentials shop: the whole catalogue in one read (products, categories,
// delivery zones, pickup points), and one product. 120 a minute is far above
// anyone browsing; it only stops a script copying the shop in a loop.
Route::middleware('throttle:120,1')->group(function () {
    Route::get('/essentials/catalogue', [EssentialsController::class, 'catalogue']);
    Route::get('/essentials/products/{product}', [EssentialsController::class, 'show']);
});

// Essentials checkout. Quote and verify are read-mostly and called on every
// page load; placing an order is a submission and throttled like one.
Route::middleware('throttle:60,1')->group(function () {
    Route::post('/essentials/cart/quote', [EssentialsCheckoutController::class, 'quote']);
    Route::post('/essentials/checkout/verify', [EssentialsCheckoutController::class, 'verify']);
});
Route::post('/essentials/checkout', [EssentialsCheckoutController::class, 'checkout'])->middleware('throttle:submissions');

// Essentials: guest order tracking (number + email), and the emailed link that
// adds past guest orders to an account (opened from the inbox, so no token).
Route::post('/essentials/orders/track', [EssentialsOrdersController::class, 'track'])->middleware('throttle:order-track');
Route::get('/essentials/my-orders/link', [EssentialsOrdersController::class, 'link'])
    ->middleware('throttle:submissions')
    ->name('essentials.link-orders');

// Koje Originals shop: the whole catalogue in one read, one outfit, and the
// measuring guide (which measurements to ask for, plus the guide video).
Route::get('/originals/catalogue', [OriginalsController::class, 'catalogue']);
Route::get('/originals/outfits/{outfit}', [OriginalsController::class, 'show']);
Route::get('/originals/guide', [OriginalsController::class, 'guide']);

// Admins open measurement files uploaded with an order through short-lived
// signed links, like form uploads — the signature is the authentication.
Route::get('/originals/order-files/{file}', [AdminOriginalsOrderController::class, 'file'])
    ->middleware('signed')->name('originals-order-files.show');
Route::get('/originals/bulk-files/{file}', [AdminOriginalsBulkRequestController::class, 'file'])
    ->middleware('signed')->name('originals-bulk-files.show');

// The choices the uniform / bulk request form offers.
Route::get('/originals/bulk-options', [OriginalsBulkRequestController::class, 'options']);

// Where a gift to Koje Group itself can be sent. A read, so it sits outside
// the submissions throttle — the donate page needs it before any write.
Route::get('/donation-accounts', [GeneralDonationController::class, 'accounts']);

// Whether an edition is taking vendor applications, and what the stalls cost.
// Public and unthrottled: a business decides whether to apply long before it
// decides whether to create an account, so this has to be readable by anyone.
Route::get('/events/{event}/vendor-info', [PublicVendorController::class, 'info']);

// Public writes. Throttled together: each one creates a row and queues mail,
// so an unlimited endpoint is both a junk-data and a sending-reputation
// problem. See registerRateLimits() in bootstrap/app.php for the reasoning.
Route::middleware('throttle:submissions')->group(function () {
    // Anyone (guest or logged-in) can register for an event.
    Route::post('/events/{event}/register', [EventRegistrationController::class, 'store']);

    // Pledge a donation towards an event. No payment is taken — the donor
    // transfers to a displayed account and reports what they sent.
    Route::post('/events/{event}/donate', [EventDonationController::class, 'store']);

    // The same pledge, but to Koje Group itself rather than one edition. The
    // row carries no event, so per-event reporting is unaffected.
    Route::post('/donate', [GeneralDonationController::class, 'store']);

    // Paying a donation through the gateway rather than transferring by hand.
    // Returns a checkout URL; the donation only counts once verified, so this
    // starting successfully means nothing about money having moved.
    Route::post('/donate/pay', [DonationPaymentController::class, 'start']);

    // Any form, submitted against one event — volunteering, feedback, whatever
    // is added next. The questions live in the form definition; this only pins
    // the event and hands over to the same handler the general form uses,
    // because two code paths would mean two sets of rules.
    Route::post('/events/{event}/forms/{form}/submit', [FormController::class, 'submitForEvent']);

    // The original volunteer URL, kept working. A deployed frontend and any
    // saved link still point here, and retiring it would break them for no gain.
    Route::post('/events/{event}/volunteer', function (Event $event, Request $request, FormSubmissionHandler $handler, FormController $controller) {
        return $controller->submitForEvent(
            $request,
            $event,
            FormDefinition::where('key', FormDefinition::KEY_VOLUNTEER)->firstOrFail(),
            $handler,
        );
    });

    // A pop-up market's vendor payment page. Only a brand name + email pair on
    // the event's CURRENT selected-vendor list is sent on to the gateway.
    Route::post('/events/{event}/vendor-payment', [PopupVendorPaymentController::class, 'start']);

    // The general (not event-scoped) form submit.
    Route::post('/forms/{form}/submit', [FormController::class, 'submit']);

    // A bespoke Koje Originals order, guest or signed in. Always placed against
    // one outfit — there is no order without a product. No payment is taken.
    Route::post('/originals/outfits/{outfit}/orders', [OriginalsOrderController::class, 'store']);

    // A uniform / bulk production quote request. Priced by the team afterwards.
    Route::post('/originals/bulk-requests', [OriginalsBulkRequestController::class, 'store']);
});

// Admin-editable forms (the donor questionnaire, the volunteer application).
// The definition drives what the wizard renders, so the questions can change
// without a deploy. Addressed by key, not id. Reading is not throttled — it is
// a plain read, and the wizard fetches it on every page load.
Route::get('/forms/{form}', [FormController::class, 'show']);

// File questions: upload first, then submit the returned token as the answer.
Route::post('/form-uploads', [FormUploadController::class, 'store'])->middleware('throttle:submissions');
// Admins open uploaded files through short-lived signed links.
Route::get('/form-uploads/{token}', [FormUploadController::class, 'show'])
    ->middleware('signed')->name('form-uploads.show');

// The registration or vendor form one event uses — its own copy, or the default.
Route::get('/events/{event}/forms/{kind}', [FormController::class, 'showForEvent'])
    ->whereIn('kind', FormDefinition::PER_EVENT_KEYS);

// Turn a signed invite into an account. The signature is what authenticates it.
// Throttled as a credential endpoint: the signature is unguessable, but an
// unlimited endpoint still invites someone to try.
Route::post('/supporters/claim', [SupporterAccountController::class, 'claim'])
    ->middleware('throttle:login')
    ->name('supporters.claim');

// What happened to a donation payment, for the page the donor lands back on.
// Outside the submissions throttle deliberately: it writes nothing the caller
// controls, and a donor refreshing a slow callback page must not be locked out
// of the answer. Rate-limited as a read instead.
Route::middleware('throttle:60,1')
    ->post('/donate/verify', [DonationPaymentController::class, 'verify']);

// The same check for the page a pop-up vendor returns to after paying.
Route::middleware('throttle:60,1')
    ->post('/events/{event}/vendor-payment/verify', [PopupVendorPaymentController::class, 'verify']);

// The payment provider's own notification that money moved. THE source of truth
// for payment status — the browser callback only asks us to check early.
//
// Deliberately outside auth:sanctum (the provider has no token) and outside the
// submissions throttle: providers retry, and throttling a retry means a payment
// that silently never confirms. Its own generous limit instead. The signature
// check inside the controller is what authenticates this, and nothing is ever
// created from the payload — an unknown reference is logged and ignored.
Route::post('/webhooks/payments', PaymentWebhookController::class)
    ->middleware('throttle:webhooks');

// Newsletter subscribe + contact form (public).
Route::post('/newsletter/subscribe', [NewsletterController::class, 'store'])
    ->middleware('throttle:contact');
Route::post('/contact', [ContactController::class, 'store'])
    ->middleware('throttle:contact');

/*
|--------------------------------------------------------------------------
| Authenticated routes (Sanctum token)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/my-registrations', [EventRegistrationController::class, 'mine']);

    Route::get('/essentials/my-orders', [EssentialsOrdersController::class, 'mine']);
    Route::post('/essentials/my-orders/link-request', [EssentialsOrdersController::class, 'requestLink'])->middleware('throttle:contact');

    /*
    |----------------------------------------------------------------------
    | Vendor routes — a signed-in business managing itself
    |----------------------------------------------------------------------
    |
    | Authenticated but NOT admin: this is the first part of the API a normal
    | user can write to beyond their own registration. Ownership is enforced by
    | VendorProfilePolicy and VendorApplicationPolicy on every route below —
    | the route group only proves someone is signed in, not which business is
    | theirs.
    */
    Route::prefix('vendor')->group(function () {
        Route::get('/profiles', [VendorProfileController::class, 'index']);
        Route::post('/profiles', [VendorProfileController::class, 'store']);
        Route::get('/profiles/{profile}', [VendorProfileController::class, 'show']);
        Route::put('/profiles/{profile}', [VendorProfileController::class, 'update']);
        Route::post('/profiles/{profile}/photos', [VendorProfileController::class, 'storePhoto']);
        Route::delete('/profile-photos/{photo}', [VendorProfileController::class, 'destroyPhoto']);

        // Every application this account has made, across every edition. This is
        // the history that makes re-applying a matter of confirming details.
        Route::get('/applications', [VendorApplicationController::class, 'index']);
        Route::post('/applications', [VendorApplicationController::class, 'store']);
        Route::get('/applications/{application}', [VendorApplicationController::class, 'show']);
        Route::put('/applications/{application}', [VendorApplicationController::class, 'update']);
        Route::post('/applications/{application}/submit', [VendorApplicationController::class, 'submit']);
        Route::post('/applications/{application}/withdraw', [VendorApplicationController::class, 'withdraw']);

        // Paying the participation fee. `verify` takes only a reference — the
        // amount and the outcome come from the provider, never from the client.
        Route::post('/applications/{application}/pay', [VendorPaymentController::class, 'start']);
        Route::post('/payments/verify', [VendorPaymentController::class, 'verify']);
        Route::get('/payments/{payment}', [VendorPaymentController::class, 'show']);

        // The dashboard in ONE request — profiles, current application,
        // checklist, resources and guide together. It is the most-loaded
        // authenticated page, and five round trips on a mobile connection is a
        // bad first impression.
        Route::get('/dashboard', [VendorResourceController::class, 'dashboard']);

        // Derived from state, never stored — see VendorChecklistBuilder.
        Route::get('/applications/{application}/checklist', [VendorResourceController::class, 'checklist']);

        // Gated on payment IN THE CONTROLLER. The frontend greys these out as a
        // courtesy; this is the boundary that actually holds.
        Route::get('/applications/{application}/resources', [VendorResourceController::class, 'resources']);
        Route::get('/applications/{application}/guide', [VendorResourceController::class, 'guide']);
        Route::post('/applications/{application}/resources/{resource}/download', [VendorResourceController::class, 'download']);
        Route::post('/applications/{application}/accept-agreement', [VendorResourceController::class, 'acceptAgreement']);
    });

    /*
    |----------------------------------------------------------------------
    | Admin-only routes
    |----------------------------------------------------------------------
    */
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::apiResource('events', AdminEventController::class);

        Route::get('/registrations', [AdminRegistrationController::class, 'index']);
        Route::get('/events/{event}/registrations', [AdminRegistrationController::class, 'forEvent']);
        Route::delete('/registrations/{registration}', [AdminRegistrationController::class, 'destroy']);

        // Receiving accounts shown in the "Support this event" modal.
        Route::get('/donation-accounts', [AdminDonationAccountController::class, 'index']);
        Route::post('/donation-accounts', [AdminDonationAccountController::class, 'store']);
        Route::put('/donation-accounts/{donationAccount}', [AdminDonationAccountController::class, 'update']);
        Route::delete('/donation-accounts/{donationAccount}', [AdminDonationAccountController::class, 'destroy']);

        // Donations. `summary` is grouped by currency — never one combined total.
        Route::get('/donations', [AdminDonationController::class, 'index']);
        Route::get('/donations/summary', [AdminDonationController::class, 'summary']);
        Route::get('/events/{event}/donations', [AdminDonationController::class, 'forEvent']);
        Route::patch('/donations/{donation}', [AdminDonationController::class, 'update']);
        Route::delete('/donations/{donation}', [AdminDonationController::class, 'destroy']);

        // Form builder — questions and options, editable like a Google Form.
        Route::get('/forms', [AdminFormController::class, 'index']);
        // Per-event registration and vendor forms.
        Route::get('/events/{event}/forms', [AdminFormController::class, 'forEvent']);
        Route::post('/events/{event}/forms/{kind}', [AdminFormController::class, 'customiseForEvent']);
        Route::delete('/events/{event}/forms/{kind}', [AdminFormController::class, 'resetForEvent']);
        Route::get('/forms/{form}', [AdminFormController::class, 'show']);
        Route::put('/forms/{form}', [AdminFormController::class, 'update']);
        Route::post('/forms/{form}/fields', [AdminFormController::class, 'storeField']);
        // Declared before the {field} wildcard so "reorder" is not swallowed by it.
        Route::put('/forms/{form}/fields/reorder', [AdminFormController::class, 'reorderFields']);
        Route::put('/form-fields/{field}', [AdminFormController::class, 'updateField']);
        Route::delete('/form-fields/{field}', [AdminFormController::class, 'destroyField']);

        // Responses to those forms.
        Route::get('/forms/{form}/submissions', [AdminFormSubmissionController::class, 'index']);
        Route::get('/forms/{form}/submissions/export', [AdminFormSubmissionController::class, 'export']);
        Route::get('/form-submissions/{submission}', [AdminFormSubmissionController::class, 'show']);
        Route::patch('/form-submissions/{submission}', [AdminFormSubmissionController::class, 'update']);
        Route::delete('/form-submissions/{submission}', [AdminFormSubmissionController::class, 'destroy']);

        // Image upload (banner images for events).
        Route::post('/uploads/image', [ImageUploadController::class, 'store']);

        // The per-edition price list. Fees vary by stall, so this is where they
        // are set — and the amount is snapshotted onto an application when it is
        // accepted, so editing it never re-prices a vendor already quoted.
        Route::get('/events/{event}/stall-types', [AdminStallTypeController::class, 'index']);
        Route::post('/events/{event}/stall-types', [AdminStallTypeController::class, 'store']);
        Route::put('/stall-types/{stallType}', [AdminStallTypeController::class, 'update']);
        Route::delete('/stall-types/{stallType}', [AdminStallTypeController::class, 'destroy']);

        // The vendor review console. Declared before the {application} wildcard
        // so "export" and "bulk-transition" are not swallowed by it — the same
        // ordering trap the form-fields "reorder" route documents.
        Route::get('/vendor-applications', [AdminVendorApplicationController::class, 'index']);
        Route::get('/vendor-applications/export', [AdminVendorApplicationController::class, 'export']);
        Route::post('/vendor-applications/bulk-transition', [AdminVendorApplicationController::class, 'bulkTransition']);
        Route::get('/vendor-applications/{application}', [AdminVendorApplicationController::class, 'show']);
        Route::patch('/vendor-applications/{application}', [AdminVendorApplicationController::class, 'update']);
        // One endpoint taking a target state, not /accept + /reject + /waitlist:
        // separate verbs would move the transition rules into the routing table.
        Route::post('/vendor-applications/{application}/transition', [AdminVendorApplicationController::class, 'transition']);

        // The vendor database — every business that has ever applied.
        Route::get('/vendor-profiles', [AdminVendorProfileController::class, 'index']);
        Route::get('/vendor-profiles/{profile}', [AdminVendorProfileController::class, 'show']);
        Route::get('/vendor-profiles/{profile}/history', [AdminVendorProfileController::class, 'history']);
        Route::patch('/vendor-profiles/{profile}', [AdminVendorProfileController::class, 'update']);

        // The money ledger. Kept separate from donations on purpose: those are
        // self-reported pledges, these are verified payments.
        Route::get('/payments', [AdminPaymentController::class, 'index']);
        Route::get('/payments/summary', [AdminPaymentController::class, 'summary']);
        Route::post('/payments/{payment}/refund', [AdminPaymentController::class, 'refund']);
        // The bank-transfer escape hatch — money that arrived outside the gateway.
        Route::post('/vendor-applications/{application}/mark-paid', [AdminPaymentController::class, 'markPaid']);

        // The vendor marketing kit, and the prose a confirmed vendor reads.
        // Files are picked from the existing media library rather than uploaded
        // again per edition — the same logo serves five markets.
        Route::get('/events/{event}/vendor-resources', [AdminVendorResourceController::class, 'index']);
        Route::post('/events/{event}/vendor-resources', [AdminVendorResourceController::class, 'store']);
        Route::put('/vendor-resources/{resource}', [AdminVendorResourceController::class, 'update']);
        Route::delete('/vendor-resources/{resource}', [AdminVendorResourceController::class, 'destroy']);
        Route::put('/events/{event}/vendor-guide', [AdminVendorResourceController::class, 'updateGuide']);

        // Pop-up market vendors: who registered, who is selected, what each
        // pays, who has paid. Changes take effect on the payment page at once.
        Route::get('/events/{event}/popup-vendors', [AdminPopupVendorController::class, 'index']);
        Route::post('/events/{event}/popup-vendors', [AdminPopupVendorController::class, 'store']);
        Route::patch('/popup-vendors/{vendor}', [AdminPopupVendorController::class, 'update']);
        Route::delete('/popup-vendors/{vendor}', [AdminPopupVendorController::class, 'destroy']);

        // One edition at a glance. Grouped queries, not one COUNT per number —
        // see the controller.
        Route::get('/events/{event}/overview', [AdminEventOverviewController::class, 'show']);

        // Event-day check-in for vendors, guests and volunteers through one
        // door. `store` takes a BATCH so the scanner can queue offline and sync
        // when the venue wifi returns.
        Route::get('/events/{event}/check-in/roster', [AdminCheckInController::class, 'roster']);
        Route::get('/events/{event}/check-in/summary', [AdminCheckInController::class, 'summary']);
        Route::post('/events/{event}/check-in', [AdminCheckInController::class, 'store']);
        Route::delete('/events/{event}/check-in/{checkIn}', [AdminCheckInController::class, 'destroy']);

        // The sponsorship-proposal numbers. Declared before the {profile}
        // wildcard so "stats" is not swallowed by it.
        Route::get('/vendor-stats', [AdminVendorProfileController::class, 'stats']);

        // Global default follow-up schedule + per-event overrides.
        Route::get('/email-schedule', [EmailScheduleSettingController::class, 'index']);
        Route::put('/email-schedule', [EmailScheduleSettingController::class, 'update']);
        Route::get('/events/{event}/schedule', [EventScheduleController::class, 'show']);
        Route::put('/events/{event}/schedule', [EventScheduleController::class, 'update']);

        // Reusable media library (campaign editor image gallery).
        Route::get('/media', [MediaAssetController::class, 'index']);
        Route::post('/media', [MediaAssetController::class, 'store']);
        Route::delete('/media/{media}', [MediaAssetController::class, 'destroy']);

        // Broadcast email campaigns.
        Route::get('/campaigns', [AdminCampaignController::class, 'index']);
        Route::post('/campaigns', [AdminCampaignController::class, 'store']);
        Route::post('/campaigns/preview', [AdminCampaignController::class, 'preview']);
        Route::get('/campaigns/{campaign}', [AdminCampaignController::class, 'show']);
        Route::put('/campaigns/{campaign}', [AdminCampaignController::class, 'update']);
        Route::post('/campaigns/{campaign}/recipients', [AdminCampaignController::class, 'uploadRecipients']);
        Route::post('/campaigns/{campaign}/send', [AdminCampaignController::class, 'send']);
        Route::put('/campaigns/{campaign}/schedule', [AdminCampaignController::class, 'schedule']);
        Route::put('/campaigns/{campaign}/recurrence', [AdminCampaignController::class, 'recurrence']);
        Route::put('/campaigns/{campaign}/pause', [AdminCampaignController::class, 'pause']);
        Route::post('/campaigns/{campaign}/triggers', [AdminCampaignController::class, 'storeTrigger']);
        Route::delete('/campaigns/{campaign}/triggers/{trigger}', [AdminCampaignController::class, 'destroyTrigger']);
        Route::delete('/campaigns/{campaign}', [AdminCampaignController::class, 'destroy']);

        // Koje Essentials: the order desk and store settings.
        Route::get('/essentials/dashboard', AdminEssentialsDashboardController::class);
        Route::get('/essentials/orders', [AdminEssentialsOrderController::class, 'index']);
        Route::get('/essentials/orders/export', [AdminEssentialsOrderController::class, 'export']);
        Route::get('/essentials/orders/{order}', [AdminEssentialsOrderController::class, 'show']);
        Route::patch('/essentials/orders/{order}', [AdminEssentialsOrderController::class, 'update']);
        Route::post('/essentials/orders/{order}/status', [AdminEssentialsOrderController::class, 'status']);
        Route::post('/essentials/orders/{order}/resolve', [AdminEssentialsOrderController::class, 'resolve']);
        Route::get('/essentials/discounts', [AdminEssentialsDiscountController::class, 'index']);
        Route::post('/essentials/discounts', [AdminEssentialsDiscountController::class, 'store']);
        Route::put('/essentials/discounts/{discount}', [AdminEssentialsDiscountController::class, 'update']);
        Route::patch('/essentials/discounts/{discount}/active', [AdminEssentialsDiscountController::class, 'toggle']);
        Route::delete('/essentials/discounts/{discount}', [AdminEssentialsDiscountController::class, 'destroy']);
        Route::get('/essentials/discounts/{discount}/redemptions', [AdminEssentialsDiscountController::class, 'redemptions']);
        Route::get('/essentials/settings', [AdminEssentialsSettingsController::class, 'show']);
        Route::put('/essentials/settings', [AdminEssentialsSettingsController::class, 'update']);

        // Koje Essentials: the catalogue, categories, delivery zones and pickup points.
        Route::get('/essentials/products', [AdminEssentialsProductController::class, 'index']);
        Route::post('/essentials/products', [AdminEssentialsProductController::class, 'store']);
        Route::put('/essentials/products/reorder', [AdminEssentialsProductController::class, 'reorder']);
        Route::get('/essentials/products/{product}', [AdminEssentialsProductController::class, 'show']);
        Route::put('/essentials/products/{product}', [AdminEssentialsProductController::class, 'update']);
        Route::patch('/essentials/products/{product}/publish', [AdminEssentialsProductController::class, 'publish']);
        Route::delete('/essentials/products/{product}', [AdminEssentialsProductController::class, 'destroy']);

        Route::get('/essentials/categories', [AdminEssentialsCategoryController::class, 'index']);
        Route::post('/essentials/categories', [AdminEssentialsCategoryController::class, 'store']);
        Route::put('/essentials/categories/reorder', [AdminEssentialsCategoryController::class, 'reorder']);
        Route::put('/essentials/categories/{category}', [AdminEssentialsCategoryController::class, 'update']);
        Route::delete('/essentials/categories/{category}', [AdminEssentialsCategoryController::class, 'destroy']);

        Route::prefix('/essentials/{kind}')
            ->whereIn('kind', ['delivery-zones', 'pickup-points'])
            ->group(function () {
                Route::get('/', [AdminEssentialsDeliveryController::class, 'index']);
                Route::post('/', [AdminEssentialsDeliveryController::class, 'store']);
                Route::put('/reorder', [AdminEssentialsDeliveryController::class, 'reorder']);
                Route::put('/{id}', [AdminEssentialsDeliveryController::class, 'update'])->whereNumber('id');
                Route::delete('/{id}', [AdminEssentialsDeliveryController::class, 'destroy'])->whereNumber('id');
            });

        // Koje Originals: the order desk, the catalogue, and the measuring guide.
        Route::get('/originals/orders', [AdminOriginalsOrderController::class, 'index']);
        Route::get('/originals/orders/{order}', [AdminOriginalsOrderController::class, 'show']);
        Route::patch('/originals/orders/{order}', [AdminOriginalsOrderController::class, 'update']);
        Route::delete('/originals/orders/{order}', [AdminOriginalsOrderController::class, 'destroy']);

        Route::get('/originals/collections', [AdminOriginalsCollectionController::class, 'index']);
        Route::post('/originals/collections', [AdminOriginalsCollectionController::class, 'store']);
        Route::put('/originals/collections/reorder', [AdminOriginalsCollectionController::class, 'reorder']);
        Route::put('/originals/collections/{collection}', [AdminOriginalsCollectionController::class, 'update']);
        Route::delete('/originals/collections/{collection}', [AdminOriginalsCollectionController::class, 'destroy']);

        Route::get('/originals/outfits', [AdminOriginalsOutfitController::class, 'index']);
        Route::post('/originals/outfits', [AdminOriginalsOutfitController::class, 'store']);
        Route::put('/originals/outfits/reorder', [AdminOriginalsOutfitController::class, 'reorder']);
        Route::get('/originals/outfits/{outfit}', [AdminOriginalsOutfitController::class, 'show']);
        Route::put('/originals/outfits/{outfit}', [AdminOriginalsOutfitController::class, 'update']);
        Route::delete('/originals/outfits/{outfit}', [AdminOriginalsOutfitController::class, 'destroy']);

        Route::get('/originals/measurement-fields', [AdminOriginalsGuideController::class, 'fields']);
        Route::post('/originals/measurement-fields', [AdminOriginalsGuideController::class, 'storeField']);
        // Declared before the {field} wildcard so "reorder" is not swallowed by it.
        Route::put('/originals/measurement-fields/reorder', [AdminOriginalsGuideController::class, 'reorderFields']);
        Route::put('/originals/measurement-fields/{field}', [AdminOriginalsGuideController::class, 'updateField']);
        Route::delete('/originals/measurement-fields/{field}', [AdminOriginalsGuideController::class, 'destroyField']);

        Route::get('/originals/guide-video', [AdminOriginalsGuideController::class, 'video']);
        // POST, not PUT: it carries a file upload, and PHP only parses
        // multipart bodies on POST.
        Route::post('/originals/guide-video', [AdminOriginalsGuideController::class, 'updateVideo']);

        // Uniform / bulk production quote requests.
        Route::get('/originals/bulk-requests', [AdminOriginalsBulkRequestController::class, 'index']);
        Route::get('/originals/bulk-requests/{bulkRequest}', [AdminOriginalsBulkRequestController::class, 'show']);
        Route::patch('/originals/bulk-requests/{bulkRequest}', [AdminOriginalsBulkRequestController::class, 'update']);
        Route::delete('/originals/bulk-requests/{bulkRequest}', [AdminOriginalsBulkRequestController::class, 'destroy']);

        // Newsletter subscribers + contact messages (read-only listings).
        Route::get('/newsletter-subscribers', function () {
            return NewsletterSubscriber::latest()->paginate(50);
        });
        Route::get('/contact-messages', function () {
            return ContactMessage::latest()->paginate(50);
        });
    });
});
