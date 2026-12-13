<?php

namespace Database\Seeders;

use App\Models\FormDefinition;
use App\Models\FormField;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Creates the two built-in forms and their starting questions.
 *
 * Idempotent: it upserts by key/slug rather than inserting, so running it again
 * on a live database re-adds anything missing without duplicating questions or
 * touching wording the admin has since edited. Only the structure is seeded —
 * labels are the admin's to change from here on.
 */
class FormDefinitionSeeder extends Seeder
{
    /**
     * Overwrite labels, help text and option labels with the copy shipped here.
     *
     * Off by default: once a form is live the admin owns its wording, and a
     * routine re-seed must never silently undo their edits. Set it only to pull
     * a copy revision into an environment nobody has customised.
     */
    public bool $resetWording = false;

    public function run(): void
    {
        DB::transaction(function () {
            $this->seedQuestionnaire();
            $this->seedVolunteer();
            $this->seedPartner();
            $this->seedFeedback();
            $this->seedVendorApplication();
            $this->seedEventRegistration();
            $this->seedPopupVendor();
        });
    }

    /**
     * The guest registration form, shared by every event.
     *
     * Slugs are name / email / phone / notes on purpose: they match the keys
     * the old fixed form posted, so a cached page or an old client still
     * submits a valid registration. Name and email are system fields — the
     * registration row and its emails are built from them.
     */
    public function seedEventRegistration(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_EVENT_REGISTRATION],
            [
                'title' => 'Event Registration',
                'description' => 'Fill in your details and we will save your spot.',
                'success_title' => "You're registered!",
                'success_body' => 'A confirmation email is on its way, and we will remind you before the event.',
            ]
        );

        $this->fields($form, [
            [
                'slug' => 'name',
                'label' => 'Full name',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'full_name',
                'placeholder' => 'Your full name',
            ],
            [
                'slug' => 'email',
                'label' => 'Email address',
                'type' => FormField::TYPE_EMAIL,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'email',
                'placeholder' => 'you@example.com',
            ],
            [
                'slug' => 'phone',
                'label' => 'Phone',
                'type' => FormField::TYPE_TEL,
                'step' => 1,
                'placeholder' => '+234 ...',
            ],
            [
                'slug' => 'notes',
                'label' => 'Anything we should know?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 1,
                'placeholder' => 'Dietary needs, questions, etc.',
            ],
        ]);
    }

    /**
     * The vendor form for pop-up markets.
     *
     * Brand name and email are system fields because the payment page matches
     * on exactly that pair — deleting either would leave selected vendors with
     * no way to pay.
     */
    public function seedPopupVendor(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_POPUP_VENDOR],
            [
                'title' => 'Vendor Registration',
                'description' => 'Tell us about your brand and what you would like to sell at this pop-up market.',
                'success_title' => 'Registration received',
                'success_body' => 'Thank you. Our team reviews every vendor and will contact you if your brand is selected, with a link to pay the vendor fee.',
            ]
        );

        $this->fields($form, [
            [
                'slug' => 'brand_name',
                'label' => 'What is your brand name?',
                'help_text' => 'Use the exact name you want to appear on our vendor list — you will enter it again to pay.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'placeholder' => 'e.g. Ada Candles',
            ],
            [
                'slug' => 'name',
                'label' => 'Contact person',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'full_name',
                'placeholder' => 'Your full name',
            ],
            [
                'slug' => 'email',
                'label' => 'Email address',
                'type' => FormField::TYPE_EMAIL,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'email',
                'placeholder' => 'you@example.com',
            ],
            [
                'slug' => 'phone',
                'label' => 'Phone number',
                'type' => FormField::TYPE_TEL,
                'step' => 1,
                'is_required' => true,
                'placeholder' => '+234 ...',
            ],
            [
                'slug' => 'products',
                'label' => 'What will you be selling?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'is_required' => true,
                'placeholder' => 'Hand-poured candles, room sprays, gift sets…',
            ],
            [
                'slug' => 'social_handle',
                'label' => 'Instagram or website',
                'type' => FormField::TYPE_TEXT,
                'step' => 2,
                'placeholder' => '@yourbrand',
            ],
            [
                'slug' => 'notes',
                'label' => 'Anything else we should know?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'placeholder' => 'Power needs, stall setup, questions…',
            ],
        ]);
    }

    /**
     * The per-edition questions on a vendor application.
     *
     * Deliberately narrow: business name, contact details, category, socials and
     * logo are columns on vendor_profiles, and duplicating them here would mean
     * a vendor retyping their own business details every edition — the exact
     * thing the profile exists to prevent.
     *
     * No field is is_system and none maps_to anything, because the name and
     * email that matter are the profile's, not an answer that could disagree
     * with it.
     *
     * Public, unlike its siblings, so the migration that introduces this form
     * can seed it ALONE. Calling run() there would re-write field order and
     * required flags on the four forms already live in production — see the
     * note in 2026_08_24_000007.
     */
    public function seedVendorApplication(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_VENDOR_APPLICATION],
            [
                'title' => 'Vendor Application',
                'description' => 'Tell us what you are bringing to this edition. Your business details are already on your profile — these questions are about this market only.',
                'success_title' => 'Application received',
                'success_body' => 'Thank you. Our team reviews every application and will be in touch within 3-5 business days with your status.',
            ]
        );

        $this->fields($form, [
            // --- Step 1: what they are selling this time ---
            [
                'slug' => 'products',
                'label' => 'What will you be selling at this market?',
                'help_text' => 'The specific products you plan to bring, not your full range.',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 1,
                'is_required' => true,
                'placeholder' => 'Hand-poured candles, room sprays, gift sets…',
            ],
            [
                'slug' => 'price_range',
                'label' => 'What price range will your products sit in?',
                'help_text' => 'Helps us balance the mix across the room.',
                'type' => FormField::TYPE_SELECT,
                'step' => 1,
                'is_required' => true,
                'options' => [
                    'under_5k' => 'Under ₦5,000',
                    '5k_20k' => '₦5,000 - ₦20,000',
                    '20k_50k' => '₦20,000 - ₦50,000',
                    'above_50k' => 'Above ₦50,000',
                ],
            ],

            // --- Step 2: what the stall needs ---
            [
                'slug' => 'stall_requirements',
                'label' => 'How do you plan to set up your stall?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'placeholder' => 'Rails, shelving, a backdrop…',
            ],
            [
                'slug' => 'needs_electricity',
                'label' => 'Do you need electricity at your stall?',
                'help_text' => 'Powered spots are limited, so we plan the floor around this.',
                'type' => FormField::TYPE_RADIO,
                'step' => 2,
                'is_required' => true,
                'options' => [
                    'yes' => 'Yes',
                    'no' => 'No',
                ],
            ],
            [
                'slug' => 'power_details',
                'label' => 'What will you be powering?',
                'help_text' => 'Only if you answered yes above.',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'placeholder' => 'A warmer, a small fridge, lighting…',
            ],
            [
                'slug' => 'tables_needed',
                'label' => 'How many tables do you need?',
                'type' => FormField::TYPE_NUMBER,
                'step' => 2,
                'placeholder' => '1',
            ],
            [
                'slug' => 'chairs_needed',
                'label' => 'How many chairs do you need?',
                'type' => FormField::TYPE_NUMBER,
                'step' => 2,
                'placeholder' => '2',
            ],

            // --- Step 3: anything else ---
            [
                'slug' => 'special_requests',
                'label' => 'Anything else we should know?',
                'help_text' => 'Access needs, a preferred spot, arriving late — tell us now rather than on the day.',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 3,
                'placeholder' => 'Optional',
            ],
            [
                'slug' => 'heard_about_us',
                'label' => 'How did you hear about this edition?',
                'type' => FormField::TYPE_SELECT,
                'step' => 3,
                'allows_other' => true,
                'options' => [
                    'previous_vendor' => 'I have traded with Koje before',
                    'instagram' => 'Instagram',
                    'whatsapp' => 'WhatsApp',
                    'friend' => 'From another vendor or a friend',
                    'website' => 'The Koje website',
                ],
            ],
        ]);
    }

    protected function seedQuestionnaire(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_QUESTIONNAIRE],
            [
                'title' => 'Creative Founder Circle — Donor Follow-Up',
                'description' => 'Thank you for supporting our work. A few questions so we can keep you connected to the impact you have made.',
                'success_title' => 'Thank you',
                'success_body' => 'Your answers are with us. We will be in touch with updates on what your support makes possible.',
            ]
        );

        $this->fields($form, [
            // --- Step 1: who they are ---
            [
                'slug' => 'full_name',
                'label' => "What's your name?",
                'help_text' => 'So we know who to thank.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                // System: the account linker and every email need a real name.
                'is_system' => true,
                'maps_to' => 'full_name',
                'placeholder' => 'Your full name',
            ],
            [
                'slug' => 'email',
                'label' => "What's your email address?",
                'help_text' => "We'll send your confirmation here. We never share it.",
                'type' => FormField::TYPE_EMAIL,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'email',
                'placeholder' => 'you@example.com',
            ],
            [
                'slug' => 'organization',
                'label' => 'Are you giving on behalf of an organisation?',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'help_text' => 'The name of your company or foundation, if there is one.',
            ],
            [
                'slug' => 'profession',
                'label' => 'What do you do?',
                'help_text' => 'Your role or industry - it helps us tailor what we send you.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
            ],
            [
                'slug' => 'country',
                'label' => 'Which country are you in?',
                'help_text' => 'This helps us understand where our supporters are based.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
            ],
            [
                'slug' => 'city',
                'label' => 'And which city?',
                'help_text' => 'Optional, but useful for inviting you to things near you.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
            ],

            // --- Step 2: the donation ---
            [
                'slug' => 'event',
                'label' => 'Which event did you support?',
                'type' => FormField::TYPE_EVENT,
                'step' => 2,
                'help_text' => "Leave blank if your gift wasn't tied to a particular event.",
            ],
            [
                'slug' => 'motivations',
                'label' => 'What motivated you to give?',
                'type' => FormField::TYPE_CHECKBOX,
                'step' => 2,
                'help_text' => 'Pick as many as apply. There is no wrong answer.',
                'allows_other' => true,
                'options' => [
                    'young_entrepreneurs' => 'I believe in supporting young entrepreneurs',
                    'creative_economy' => 'I am passionate about the creative economy',
                    'know_someone' => 'I know someone involved in the initiative',
                    'give_back' => 'I want to give back to the community',
                ],
            ],

            // --- Step 3: staying involved ---
            [
                'slug' => 'interests',
                'label' => 'Which areas of our work interest you most?',
                'help_text' => "We'll focus your updates on what you choose here.",
                'type' => FormField::TYPE_CHECKBOX,
                'step' => 3,
                'allows_other' => true,
                'options' => [
                    'entrepreneurship' => 'Entrepreneurship Development',
                    'creative_industry' => 'Creative Industry Growth',
                    'youth_empowerment' => 'Youth Empowerment',
                    'networking' => 'Networking & Community Building',
                    'mentorship' => 'Mentorship',
                    'events_workshops' => 'Events & Workshops',
                ],
            ],
            [
                'slug' => 'support_types',
                'label' => 'Beyond giving, how else might you support us?',
                'help_text' => "Only if you'd like to. Tick anything you're open to.",
                'type' => FormField::TYPE_CHECKBOX,
                'step' => 3,
                'allows_other' => true,
                'options' => [
                    'mentorship' => 'Mentorship',
                    'sponsorship' => 'Sponsorship',
                    'partnership' => 'Partnership',
                    'volunteering' => 'Volunteering',
                    'speaking' => 'Speaking at events',
                    'not_now' => 'Not at the moment',
                ],
            ],
            [
                'slug' => 'success_definition',
                'label' => 'What would success look like to you?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 3,
                'help_text' => 'In your own words - what would make you glad you supported us?',
            ],
            [
                'slug' => 'wants_updates',
                'label' => 'Would you like updates on our work?',
                'help_text' => 'You can unsubscribe at any time.',
                'type' => FormField::TYPE_RADIO,
                'step' => 3,
                'options' => [
                    'yes' => 'Yes, keep me posted',
                    'no' => 'No thank you',
                    'maybe' => "Maybe — I'd like to learn more first",
                ],
            ],
        ]);
    }

    /**
     * Post-event feedback.
     *
     * No event question: feedback is always reached from one event's page, so
     * the event is pinned from the URL. Asking again would let someone file
     * feedback against the wrong event, and would be a question with an
     * already-known answer.
     */
    protected function seedFeedback(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_FEEDBACK],
            [
                'title' => 'How did we do?',
                'description' => 'Tell us what worked and what did not. It only takes a minute, and it shapes the next one.',
                'success_title' => 'Thank you',
                'success_body' => 'Your feedback is with the team. We read every response.',
            ]
        );

        $this->fields($form, [
            [
                'slug' => 'name',
                'label' => "What's your name?",
                'help_text' => 'Optional — leave it blank to give feedback anonymously.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_system' => true,
                'maps_to' => 'full_name',
                'placeholder' => 'Your name',
            ],
            [
                'slug' => 'email',
                'label' => "What's your email address?",
                'help_text' => 'Only if you would like a reply. We never share it.',
                'type' => FormField::TYPE_EMAIL,
                'step' => 1,
                'is_system' => true,
                'maps_to' => 'email',
                'placeholder' => 'you@example.com',
            ],
            [
                'slug' => 'rating',
                'label' => 'Overall, how was the event?',
                'type' => FormField::TYPE_RADIO,
                'step' => 1,
                'is_required' => true,
                'options' => [
                    'excellent' => 'Excellent',
                    'good' => 'Good',
                    'okay' => 'Okay',
                    'poor' => 'Poor',
                ],
            ],
            [
                'slug' => 'highlight',
                'label' => 'What did you enjoy most?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'placeholder' => 'The part that stayed with you…',
            ],
            [
                'slug' => 'improvement',
                'label' => 'What would you change?',
                'help_text' => 'Be as blunt as you like — this is the useful part.',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'placeholder' => 'What did not work…',
            ],
            [
                'slug' => 'would_recommend',
                'label' => 'Would you recommend a Koje Group event to a friend?',
                'type' => FormField::TYPE_RADIO,
                'step' => 2,
                'options' => [
                    'yes' => 'Yes',
                    'maybe' => 'Maybe',
                    'no' => 'No',
                ],
            ],
        ]);
    }

    protected function seedVolunteer(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_VOLUNTEER],
            [
                'title' => 'Volunteer with Koje Group',
                'description' => 'Lend your time and skills to the creative community. Tell us a little about yourself.',
                'success_title' => 'Application received',
                'success_body' => 'Thank you for offering your time. We review every application and will be in touch soon.',
            ]
        );

        $this->fields($form, [
            [
                'slug' => 'name',
                'label' => "What's your name?",
                'help_text' => "So we know who we're talking to.",
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'full_name',
                'placeholder' => 'Your full name',
            ],
            [
                'slug' => 'email',
                'label' => "What's your email address?",
                'help_text' => "We'll send your confirmation here. We never share it.",
                'type' => FormField::TYPE_EMAIL,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'email',
                'placeholder' => 'you@example.com',
            ],
            [
                'slug' => 'phone',
                'label' => "What's your phone number?",
                'help_text' => 'Only used if we need to reach you quickly about a shift.',
                'type' => FormField::TYPE_TEL,
                'step' => 1,
                'placeholder' => '+234 ...',
            ],
            [
                'slug' => 'event',
                'label' => 'Which event would you like to help with?',
                'type' => FormField::TYPE_EVENT,
                'step' => 2,
                'help_text' => 'Leave blank to volunteer with us generally.',
            ],
            [
                'slug' => 'availability',
                'label' => 'When are you usually available?',
                'help_text' => "A rough idea is fine - we'll confirm the details with you later.",
                'type' => FormField::TYPE_RADIO,
                'step' => 2,
                'options' => [
                    'weekdays' => 'Weekdays',
                    'weekends' => 'Weekends',
                    'evenings' => 'Evenings',
                    'flexible' => 'Flexible',
                ],
            ],
            // Free text rather than a checklist, for the same reason as the
            // partner form: people describe what they can do far better than a
            // fixed list of five labels can.
            [
                'slug' => 'skills',
                'label' => 'What can you help with?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'help_text' => 'Anything you can offer — a skill, your time, or just a willing pair of hands. No experience is needed for most of what we do.',
                'placeholder' => 'e.g. I can help set up stalls, or mentor someone starting out',
            ],
            [
                'slug' => 'motivation',
                'label' => 'Why would you like to volunteer with us?',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 3,
                'help_text' => 'A sentence or two is plenty. We read every one.',
            ],
        ]);
    }

    /**
     * The partnership enquiry.
     *
     * Aimed at organisations rather than individuals, so it opens with who they
     * are and what they can offer, not personal details. Nothing here maps to a
     * donation — a partner who wants to give money is pointed at the donate
     * flow instead, which records the transfer properly.
     */
    protected function seedPartner(): void
    {
        $form = FormDefinition::firstOrCreate(
            ['key' => FormDefinition::KEY_PARTNER],
            [
                'title' => 'Partner with Koje Group',
                'description' => 'Host an edition, sponsor a cohort, take on an intern, or bring something we have not thought of. Tell us what you have in mind.',
                'success_title' => 'Thank you',
                'success_body' => 'Your enquiry is with us. Someone from the team will be in touch to talk it through properly.',
            ]
        );

        $this->fields($form, [
            // --- Step 1: who is asking ---
            [
                'slug' => 'organization',
                'label' => 'What is the name of your organisation?',
                'help_text' => 'Put your own name here if you are enquiring as an individual.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                'placeholder' => 'Organisation or company name',
            ],
            [
                'slug' => 'contact_name',
                'label' => 'Who should we speak to?',
                'help_text' => 'The person we should reply to.',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'is_required' => true,
                // System: every reply and confirmation needs a real name.
                'is_system' => true,
                'maps_to' => 'full_name',
                'placeholder' => 'Full name',
            ],
            [
                'slug' => 'role',
                'label' => 'What is their role?',
                'type' => FormField::TYPE_TEXT,
                'step' => 1,
                'placeholder' => 'e.g. Marketing Lead',
            ],
            [
                'slug' => 'email',
                'label' => 'What email should we use?',
                'help_text' => "We'll send your confirmation here. We never share it.",
                'type' => FormField::TYPE_EMAIL,
                'step' => 1,
                'is_required' => true,
                'is_system' => true,
                'maps_to' => 'email',
                'placeholder' => 'you@example.com',
            ],
            [
                'slug' => 'phone',
                'label' => 'And a phone number?',
                'help_text' => 'Only used if a conversation would be quicker than email.',
                'type' => FormField::TYPE_TEL,
                'step' => 1,
                'placeholder' => '+234 ...',
            ],

            // --- Step 2: what the partnership looks like ---
            // Free text rather than a checklist: partnerships rarely match one
            // of a fixed set, and the list only made people pick the nearest
            // wrong option before explaining themselves properly below.
            [
                'slug' => 'partnership_type',
                'label' => 'How would you like to work with us?',
                'help_text' => 'In your own words — hosting, sponsorship, internships, supply, media, or something we have not thought of.',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 2,
                'is_required' => true,
                'placeholder' => 'e.g. We would like to host an edition at our venue',
            ],
            // No event question: partnering is a relationship with Koje Group,
            // not with one edition. Anyone with a specific event in mind can say
            // so in the question above or in the proposal.
            [
                'slug' => 'sector',
                'label' => 'What sector are you in?',
                'type' => FormField::TYPE_TEXT,
                'step' => 2,
                'placeholder' => 'e.g. Banking, hospitality, fashion',
            ],

            // --- Step 3: the detail ---
            [
                'slug' => 'proposal',
                'label' => 'Tell us what you have in mind.',
                'help_text' => 'What you would like to do, and what you would need from us.',
                'type' => FormField::TYPE_TEXTAREA,
                'step' => 3,
                'is_required' => true,
            ],
            [
                'slug' => 'timeline',
                'label' => 'When were you hoping to start?',
                'type' => FormField::TYPE_RADIO,
                'step' => 3,
                'options' => [
                    'asap' => 'As soon as possible',
                    'quarter' => 'Within the next three months',
                    'year' => 'Sometime this year',
                    'exploring' => 'Just exploring for now',
                ],
            ],
            [
                'slug' => 'wants_updates',
                'label' => 'Would you like updates on our work?',
                'help_text' => 'Occasional email about upcoming editions and what the programmes achieved. Unsubscribe any time.',
                'type' => FormField::TYPE_RADIO,
                'step' => 3,
                'options' => [
                    'yes' => 'Yes, keep me posted',
                    'no' => 'No thanks',
                ],
            ],
        ]);
    }

    /**
     * Upsert a list of questions onto a form.
     *
     * Matched by slug, so re-running never duplicates. Existing rows keep their
     * label and help text — the admin owns the wording once it is live — while
     * position and the system flags are re-asserted from here.
     *
     * @param  array<int, array<string, mixed>>  $fields
     */
    protected function fields(FormDefinition $form, array $fields): void
    {
        foreach (array_values($fields) as $position => $definition) {
            $options = $definition['options'] ?? [];
            unset($definition['options']);

            $field = $form->fields()->firstOrNew(['slug' => $definition['slug']]);

            // Wording the admin may have changed is only set on first creation,
            // unless the caller explicitly asks for the shipped copy back.
            if (! $field->exists || $this->resetWording) {
                $field->fill($definition);
            } else {
                $field->fill([
                    'type' => $definition['type'],
                    'step' => $definition['step'],
                    'is_system' => $definition['is_system'] ?? false,
                    'maps_to' => $definition['maps_to'] ?? null,
                ]);
            }

            $field->position = $position;
            $field->is_required = $definition['is_required'] ?? $field->is_required ?? false;
            $field->allows_other = $definition['allows_other'] ?? $field->allows_other ?? false;
            $form->fields()->save($field);

            foreach (array_values(array_keys($options)) as $i => $value) {
                $option = $field->options()->firstOrNew(['value' => $value]);
                if (! $option->exists || $this->resetWording) {
                    $option->label = $options[$value];
                }
                $option->position = $i;
                $option->is_active = true;
                $field->options()->save($option);
            }
        }
    }
}
