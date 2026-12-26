/**
 * Runtime feature flags.
 *
 * Anonymous Q&A email sending is switched OFF by default while the
 * upstream mail provider (Maileroo) is not delivering. It is re-enabled
 * by setting ANONYMOUS_EMAIL_ENABLED=1 in the container environment and
 * recreating the container -- no code change, no rebuild.
 *
 * WHY THE DEFAULT IS OFF RATHER THAN ON:
 * the flag only exists because the mail provider is broken, and a broken
 * provider is the failure mode we are guarding against. If the variable
 * is missing, misspelled, or dropped by a redeploy, the feature stays
 * off and the app is quietly working. The opposite default would let the
 * broken path come back silently on the next deploy.
 *
 * WHY THE READ IS INSIDE THE FUNCTION:
 * a module-level `process.env` read can be evaluated at BUILD time and
 * inlined into the server bundle, which would bake the build-time value
 * in and make the runtime environment change invisible. Reading it per
 * call keeps the value live.
 */

/**
 * Whether anonymous Q&A emails may be sent.
 *
 * Only the exact string "1" enables the feature. Everything else -- unset,
 * empty, "0", "true", "yes" -- leaves it disabled.
 */
export function anonymousEmailEnabled(): boolean {
  return process.env.ANONYMOUS_EMAIL_ENABLED === "1";
}

/**
 * Message shown to a participant whose anonymous question cannot be sent.
 * The provider outage is the reason; this is deliberately not an apology
 * for the feature itself, which is only temporarily switched off.
 */
export const ANONYMOUS_DISABLED_MESSAGE =
  "Anonymous questions are temporarily unavailable while we fix the email provider. " +
  "Please add your question to the Secret Santa Google Sheet instead -- your Secret Santa will see it there.";
