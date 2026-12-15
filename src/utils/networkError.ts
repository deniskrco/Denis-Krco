export function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message || '';
  }
  if (typeof err === 'string') {
    return err;
  }
  if (err && typeof err === 'object') {
    const maybeMsg = (err as { message?: unknown }).message;
    if (typeof maybeMsg === 'string') return maybeMsg;
    const maybeDetails = (err as { details?: unknown }).details;
    if (typeof maybeDetails === 'string') return maybeDetails;
  }
  return '';
}

export function isNetworkError(err: unknown): boolean {
  if (!err) return false;

  const msg = extractErrorMessage(err).toLowerCase();
  const name = err instanceof Error ? err.name.toLowerCase() : '';

  if (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network error') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('fetch failed') ||
    msg.includes('err_internet_disconnected') ||
    msg.includes('econnrefused') ||
    msg.includes('net::err_') ||
    name === 'authretryablefetcherror'
  ) {
    return true;
  }

  if (err instanceof TypeError && msg.includes('fetch')) {
    return true;
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.onLine === false &&
    (name === 'typeerror' || msg.includes('fetch') || msg === '')
  ) {
    return true;
  }

  if (err instanceof Error && 'cause' in err && err.cause) {
    return isNetworkError(err.cause);
  }

  return false;
}

export function getFriendlyErrorMessage(
  err: unknown,
  networkErrorMessage: string,
  fallbackMessage: string
): string {
  if (isNetworkError(err)) {
    return networkErrorMessage;
  }
  const msg = extractErrorMessage(err).trim();
  return msg || fallbackMessage;
}

export function toFriendlyError(
  err: unknown,
  networkErrorMessage: string,
  fallbackMessage: string
): Error {
  const friendly = getFriendlyErrorMessage(err, networkErrorMessage, fallbackMessage);
  return new Error(friendly);
}
