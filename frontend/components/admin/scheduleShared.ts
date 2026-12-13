import type { ScheduleTouchType } from "@/utils/api";

/** Human labels + descriptions for each lifecycle touch. */
export const TOUCH_META: Record<
  ScheduleTouchType,
  { label: string; hint: string; forcesDayZero?: boolean }
> = {
  reminder_week: {
    label: "Week reminder",
    hint: "An early heads-up as the event approaches.",
  },
  reminder_day: {
    label: "Day-before reminder",
    hint: "Final logistics the day before.",
  },
  day_of: {
    label: "Day-of email",
    hint: "A same-day nudge before it starts.",
  },
  thank_you: {
    label: "Thank-you / recap",
    hint: "Sent after the event ends, with a feedback ask.",
  },
};

/** Normalise "HH:MM:SS" or "HH:MM" to the "HH:MM" an <input type=time> wants. */
export function toTimeInput(value: string): string {
  return value.slice(0, 5);
}
