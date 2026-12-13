<?php

namespace App\Contracts;

/**
 * A campaign email addressee. Implemented by both CampaignRecipient (a campaign's
 * stored audience) and CampaignRunRecipient (one run's send ledger) so CampaignEmail
 * can render either without widening its type to mixed.
 *
 * Eloquent supplies both properties via __get; the interface documents the shape
 * the branded template relies on.
 *
 * @property string $email
 * @property string|null $name
 */
interface MailRecipient {}
