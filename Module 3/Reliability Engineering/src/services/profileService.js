
const DEFAULT_AVATAR = {
  url: 'https://cdn.aurora-profiles.dev/avatars/default.png',
  initials: '?',
  source: 'fallback',
};

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Check whether an error is safe to retry.
function isRetryable(error) {
  if (!error) return false;

  // Timeouts and aborted requests are retryable.
  if (error.name === 'AbortError') {
    return true;
  }

  // Network errors have no HTTP status.
  if (error.status === undefined || error.status === null) {
    return true;
  }

  // Retry rate limits and server errors.
  return error.status === 429 ||
    (error.status >= 500 && error.status <= 599);
}

// Execute an operation with a timeout.
async function withTimeout(operation, timeoutMs) {
  const controller = new AbortController();
  let timer;

  try {
    const timeoutPromise = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();

        const error = new Error('Operation timed out');
        error.name = 'AbortError';
        reject(error);
      }, timeoutMs);
    });

    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      timeoutPromise,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// Retry only temporary failures with exponential backoff.
async function withRetry(operation, options = {}) {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 25;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const finalAttempt = attempt === maxAttempts - 1;

      if (finalAttempt || !isRetryable(error)) {
        throw error;
      }

      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
}

// Fetch profile avatar with timeout, retry, and fallback.
async function getProfileWithAvatar(authorId, avatarClient, options = {}) {
  const timeoutMs = options.timeoutMs ?? 200;
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 25;

  try {
    const avatar = await withRetry(
      () =>
        withTimeout(
          signal => avatarClient.getAvatar(authorId, { signal }),
          timeoutMs
        ),
      { maxAttempts, baseDelayMs }
    );

    return {
      authorId,
      avatar,
      degraded: false,
    };
  } catch (error) {
    return {
      authorId,
      avatar: DEFAULT_AVATAR,
      degraded: true,
    };
  }
}

module.exports = {
  DEFAULT_AVATAR,
  sleep,
  isRetryable,
  withTimeout,
  withRetry,
  getProfileWithAvatar,
};
