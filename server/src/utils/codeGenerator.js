// ============================================================================
// Referral Code Generator
// Generates collision-resistant 8-character alphanumeric codes.
// Uses nanoid with a custom alphabet for URL-safe, human-readable codes.
// ============================================================================

const { customAlphabet } = require('nanoid');

// Alphabet: uppercase + digits, excluding ambiguous chars (0/O, 1/I/L)
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 8;

const generateCode = customAlphabet(ALPHABET, CODE_LENGTH);

/**
 * Generate a unique 8-character referral code.
 * @returns {string} e.g., "X7K3M9PQ"
 */
function generateReferralCode() {
  return generateCode();
}

module.exports = { generateReferralCode };
