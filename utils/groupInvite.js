'use strict';

const INVITE_CODE_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;

/**
 * Convert a WhatsApp group invite URL or raw invite code into a code accepted
 * by Baileys' groupAcceptInvite method.
 */
function normalizeInviteCode(value) {
  if (typeof value !== 'string') return null;

  const input = value.trim();
  if (!input) return null;

  const urlMatch = input.match(
    /(?:https?:\/\/)?(?:chat\.whatsapp\.com|wa\.me)\/([A-Za-z0-9_-]+)/i
  );
  const code = (urlMatch ? urlMatch[1] : input).replace(/[\s#?].*$/, '');

  return INVITE_CODE_PATTERN.test(code) ? code : null;
}

/**
 * Read comma/newline-separated invite URLs or codes and return unique codes.
 */
function getConfiguredInviteCodes(value = process.env.GROUP_INVITES) {
  return [...new Set(
    String(value || '')
      .split(/[\n,]+/)
      .map(normalizeInviteCode)
      .filter(Boolean)
  )];
}

module.exports = {
  normalizeInviteCode,
  getConfiguredInviteCodes
};
