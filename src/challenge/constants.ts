/**
 * Fill these in before offering a reward.
 * ShorProof ships with placeholders on purpose. Do not put a made-up prize here.
 */
export const BOUNTY = {
  prizeLabel: 'Prize not set',
  claimInstructions:
    'Claim instructions have not been published. Edit src/challenge/constants.ts, then run npm run generate-challenge and keep challenge-secret.json offline. Tell people where to send the claim code from the plaintext, and check that code against the secret file before you pay anyone.',
} as const
