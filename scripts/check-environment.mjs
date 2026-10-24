// Full checks may create fixture schemas. Never select the operational database.
export function checkEnvironment(source, { fast = false } = {}) {
  const env = { ...source, RESEARCH_TEST_ISOLATED: '1', TWELVEDATA_API_KEY: '', OPENAI_API_KEY: '', FRED_API_KEY: '', NEXT_TELEMETRY_DISABLED: '1', AUTO_DATA_REFRESH_ENABLED: '0', PYTHONDONTWRITEBYTECODE: '1' };
  for (const key of Object.keys(env)) if (/^PG(?:HOST|HOSTADDR|PORT|DATABASE|USER|PASSWORD|PASSFILE|OPTIONS|SERVICE|SERVICEFILE|SSLMODE|SSLROOTCERT|SSLCERT|SSLKEY)$/.test(key)) delete env[key];
  if (fast) {
    for (const key of ['DATABASE_URL', 'TEST_DATABASE_URL', 'CALENDAR_TEST_DATABASE_URL', 'TEST_INSTANCE_ID']) delete env[key];
    return env;
  }
  const value = source.TEST_DATABASE_URL;
  if (!value) throw Error('Full checks require explicit TEST_DATABASE_URL; operational DATABASE_URL is never selected.');
  let url, name;
  try { url = new URL(value); name = decodeURIComponent(url.pathname.slice(1)); }
  catch { throw Error('Invalid test database configuration. Credentials are not logged.'); }
  const redirect = [...url.searchParams.keys()].some(key => ['host', 'hostaddr', 'port', 'database', 'dbname', 'service', 'options'].includes(key.toLowerCase()));
  if (!['postgres:', 'postgresql:'].includes(url.protocol)
    || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    || url.port !== '55432' || decodeURIComponent(url.username) !== 'research_test_runner'
    || !/^research_test(?:_[a-z0-9]+)?$/.test(name) || redirect || url.hash || [...url.searchParams].length
    || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(source.TEST_INSTANCE_ID ?? '')) {
    throw Error('Full checks accept only an explicit local research_test on port55432 with research_test_runner, protected TEST_INSTANCE_ID and no connection overrides.');
  }
  for (const key of ['DATABASE_URL', 'TEST_DATABASE_URL', 'CALENDAR_TEST_DATABASE_URL']) env[key] = value;
  return env;
}
