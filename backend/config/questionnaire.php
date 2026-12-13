<?php

/*
|--------------------------------------------------------------------------
| Donor questionnaire + volunteer options
|--------------------------------------------------------------------------
|
| The multi-select option lists live here rather than as database columns so
| rewording or adding an option is a one-line edit, not a migration. Answers are
| stored in a JSON column keyed by these slugs; validation and the admin CSV
| export both read from this file, so the three can never drift apart.
|
| Slugs are the stored value and must stay stable — change a `label` freely, but
| changing a key orphans every answer already recorded under the old one.
|
*/

return [

    // Q3 — What inspired you to support?
    'motivations' => [
        'young_entrepreneurs' => 'I believe in supporting young entrepreneurs',
        'creative_economy' => 'I am passionate about the creative economy',
        'know_someone' => 'I know someone involved in the initiative',
        'give_back' => 'I want to give back to the community',
        'other' => 'Other',
    ],

    // Q5 — Which areas of our work interest you most? (multi-select)
    'interests' => [
        'entrepreneurship' => 'Entrepreneurship Development',
        'creative_industry' => 'Creative Industry Growth',
        'youth_empowerment' => 'Youth Empowerment',
        'networking' => 'Networking & Community Building',
        'mentorship' => 'Mentorship',
        'events_workshops' => 'Events & Workshops',
        'other' => 'Other',
    ],

    // Q7 — Other ways you'd like to support. Doubles as the volunteer skills
    // list (Phase 3), which is why it lives in a shared config file.
    'support_types' => [
        'mentorship' => 'Mentorship',
        'sponsorship' => 'Sponsorship',
        'partnership' => 'Partnership',
        'volunteering' => 'Volunteering',
        'speaking' => 'Speaking at events',
        'not_now' => 'Not at the moment',
        'other' => 'Other',
    ],

    // Q6 — Join the community? A `yes` also subscribes the address to the
    // newsletter, which is the entire point of asking.
    'update_preferences' => [
        'yes' => 'Yes',
        'no' => 'No',
        'maybe' => "Maybe, I'd like to learn more",
    ],

    'volunteer_availability' => [
        'weekdays' => 'Weekdays',
        'weekends' => 'Weekends',
        'evenings' => 'Evenings',
        'flexible' => 'Flexible',
    ],

    // Hours after a donation before the questionnaire invite is sent. A setting
    // rather than a hardcoded number so the cadence can be tuned without a deploy.
    'invite_delay_hours' => (int) env('QUESTIONNAIRE_INVITE_DELAY_HOURS', 24),

];
