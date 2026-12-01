// Only persistent, genuine authentication failures may disable a mailbox, and only after 24 hours.
const TRANSIENT = /UNAVAILABLE|temporar|timed? ?out|timeout|ECONN|ENOTFOUND|EAI_AGAIN|dns|network|socket|connection (reset|closed|refused)|\b5\d\d\b|\b429\b|throttl|too many/i;
const AUTH = /invalid_grant|unauthorized|reconnect|AUTHENTICATIONFAILED|authentication failed|invalid credentials|LOGIN failed|\b401\b|revoked/i;
export const DEACTIVATE_AFTER_MS = 24 * 60 * 60 * 1000;
export function isTransientFailure(message: string) { return TRANSIENT.test(message); }
export function shouldDeactivateConnection(message: string, firstFailureAt: string, now = Date.now()) {
  if (isTransientFailure(message) || !AUTH.test(message)) return false;
  return now - new Date(firstFailureAt).getTime() >= DEACTIVATE_AFTER_MS;
}
