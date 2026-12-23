/**
 * Sales tax configuration.
 *
 * Change the rate here and every quote, order, and receipt follows.
 * The real backend must be the source of truth for tax at checkout.
 */
export const TAX_RATE = 0.0625;

/** Human-readable label shown next to the tax line (kept in sync with the rate). */
export const TAX_LABEL = `${Number((TAX_RATE * 100).toFixed(3))}% MA meals tax`;
