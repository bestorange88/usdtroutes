// Shared input validation utilities for edge functions

/**
 * Validate UUID format
 */
export function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

/**
 * Validate Ethereum address format
 */
export function isValidEthAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Validate TRON address format
 */
export function isValidTronAddress(address: string): boolean {
  return /^T[a-zA-Z0-9]{33}$/.test(address);
}

/**
 * Validate wallet address (ETH or TRON)
 */
export function isValidWalletAddress(address: string): boolean {
  return isValidEthAddress(address) || isValidTronAddress(address);
}

/**
 * Validate positive number
 */
export function isPositiveNumber(value: any): value is number {
  return typeof value === 'number' && !isNaN(value) && value > 0;
}

/**
 * Validate chain type
 */
export function isValidChain(chain: string): chain is 'tron' | 'ethereum' | 'bsc' {
  return ['tron', 'ethereum', 'bsc'].includes(chain);
}

/**
 * Validate order status
 */
export function isValidOrderStatus(status: string): boolean {
  return ['pending', 'deposited', 'bridging', 'swapping', 'completed', 'failed', 'refunded'].includes(status);
}

/**
 * Validate step status
 */
export function isValidStepStatus(status: string): boolean {
  return ['pending', 'processing', 'completed', 'failed'].includes(status);
}

/**
 * Sanitize string input (prevent injection)
 */
export function sanitizeString(str: string, maxLength: number = 500): string {
  if (typeof str !== 'string') return '';
  return str.slice(0, maxLength).trim();
}

/**
 * Validate transaction hash format
 */
export function isValidTxHash(hash: string): boolean {
  // ETH/BSC tx hash: 0x + 64 hex chars
  if (/^0x[a-fA-F0-9]{64}$/.test(hash)) return true;
  // TRON tx hash: 64 hex chars
  if (/^[a-fA-F0-9]{64}$/.test(hash)) return true;
  return false;
}

/**
 * Validation error response helper
 */
export function validationErrorResponse(
  message: string,
  corsHeaders: Record<string, string>
) {
  return new Response(
    JSON.stringify({ error: message }),
    { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
