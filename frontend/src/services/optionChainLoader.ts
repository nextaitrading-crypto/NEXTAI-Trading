export interface ExpiriesLoadResult {
  expiries: string[];
  selectedExpiry: string;
  error: string | null;
  status: 'LOADED' | 'EMPTY' | 'UNAVAILABLE';
}

export async function fetchOptionExpiriesSafely(
  fetcher: () => Promise<string[]>,
  currentSelectedExpiry = '',
  timeoutMs = 8000
): Promise<ExpiriesLoadResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Option expiry request timed out.')), timeoutMs);
    });
    const dates = await Promise.race([fetcher(), timeoutPromise]);
    if (!Array.isArray(dates) || dates.length === 0) {
      return {
        expiries: [],
        selectedExpiry: '',
        error: 'No NIFTY option expiry dates are currently available from the backend.',
        status: 'EMPTY',
      };
    }
    const nextSelected =
      currentSelectedExpiry && dates.includes(currentSelectedExpiry)
        ? currentSelectedExpiry
        : dates[0];
    return {
      expiries: dates,
      selectedExpiry: nextSelected,
      error: null,
      status: 'LOADED',
    };
  } catch (err: any) {
    const msg = err?.message || 'Backend option-chain endpoint unavailable.';
    return {
      expiries: [],
      selectedExpiry: '',
      error: `Option Chain data unavailable (${msg}). Operating in READ_ONLY_EDUCATIONAL mode without fabricated expiries.`,
      status: 'UNAVAILABLE',
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
