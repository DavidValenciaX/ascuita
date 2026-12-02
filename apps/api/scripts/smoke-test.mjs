const baseUrl = process.argv[2] || process.env.SMOKE_TEST_URL;

if (!baseUrl) {
  console.error(
    'Usage: node apps/api/scripts/smoke-test.mjs <base-url> (or set SMOKE_TEST_URL)'
  );
  process.exit(1);
}

function readPositiveInt(name, fallback) {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

// Defaults suit container healthchecks, which retry on their own. Post-deploy
// checks raise them so a cold start on a fresh revision is not reported as a failure.
const attempts = readPositiveInt('SMOKE_TEST_ATTEMPTS', 1);
const timeoutMs = readPositiveInt('SMOKE_TEST_TIMEOUT_MS', 5_000);
const retryDelayMs = readPositiveInt('SMOKE_TEST_RETRY_DELAY_MS', 3_000);

const normalizedBaseUrl = baseUrl.replace(/\/$/u, '');
const endpoints = ['/health', '/ready'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function describeError(error) {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause instanceof Error ? ` (${error.cause.message})` : '';
  return `${error.name}: ${error.message}${cause}`;
}

async function checkEndpoint(endpoint) {
  const url = `${normalizedBaseUrl}${endpoint}`;
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    return { url, error };
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    return { url, error: `HTTP ${response.status}, response was not JSON` };
  }

  const endpointIsReady = endpoint === '/ready' ? payload.ready === true : true;
  if (response.status !== 200 || payload.ok !== true || !endpointIsReady) {
    return { url, error: `HTTP ${response.status}`, payload };
  }

  return { url };
}

for (const endpoint of endpoints) {
  for (let attempt = 1; ; attempt++) {
    const { url, error, payload } = await checkEndpoint(endpoint);
    if (!error) {
      console.log(`Smoke test passed for ${url}`);
      break;
    }

    const message = describeError(error);
    const details = payload === undefined ? [message] : [message, payload];
    if (attempt >= attempts) {
      console.error(`Smoke test failed for ${url} after ${attempt} attempt(s):`, ...details);
      process.exit(1);
    }

    console.warn(`Attempt ${attempt}/${attempts} failed for ${url}:`, ...details);
    await sleep(retryDelayMs);
  }
}
