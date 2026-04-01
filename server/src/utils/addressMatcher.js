// ============================================================================
// Address Matcher Utility
// Normalizes and compares shipping addresses to detect self-referral.
// Uses token overlap scoring for fuzzy matching.
// ============================================================================

const stringSimilarity = require('string-similarity');
const crypto = require('crypto');

/**
 * Normalize an address string for comparison.
 * Removes punctuation, extra spaces, and converts to lowercase.
 */
function normalizeAddress(address) {
  return address
    .toLowerCase()
    .replace(/[.,#\-\/\\]/g, ' ')   // replace punctuation with spaces
    .replace(/\b(apt|apartment|suite|ste|unit|floor|fl|room|rm|building|bldg)\b/g, '') // remove common prefixes
    .replace(/\s+/g, ' ')            // collapse whitespace
    .trim();
}

/**
 * Create a hash of a normalized address for fast DB-level comparison.
 */
function hashAddress(addressLine1, city, state, pincode) {
  const normalized = normalizeAddress(`${addressLine1} ${city} ${state} ${pincode}`);
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

/**
 * Compare two addresses and return a similarity score (0-1).
 * Score > 0.75 is considered a strong match.
 */
function compareAddresses(addr1, addr2) {
  const norm1 = normalizeAddress(
    `${addr1.addressLine1} ${addr1.city} ${addr1.state} ${addr1.pincode}`
  );
  const norm2 = normalizeAddress(
    `${addr2.addressLine1} ${addr2.city} ${addr2.state} ${addr2.pincode}`
  );

  // Exact hash match
  if (norm1 === norm2) return 1.0;

  // Fuzzy string similarity
  const similarity = stringSimilarity.compareTwoStrings(norm1, norm2);

  // Pincode exact match boosts score
  const pincodeMatch = addr1.pincode === addr2.pincode ? 0.15 : 0;

  return Math.min(1.0, similarity + pincodeMatch);
}

module.exports = { normalizeAddress, hashAddress, compareAddresses };
