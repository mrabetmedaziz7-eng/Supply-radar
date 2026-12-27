const FIXED_CSV_URLS = {
  ir_public:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vS1HFup2VJj8AynPIHFctWE2Ft3OJCgCawFbvvwasryjkcCiY1PMbsdTkmF8juCF5vqZxeKlfSeXKK3/pub?gid=157558908&single=true&output=csv',
  supply:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vS1HFup2VJj8AynPIHFctWE2Ft3OJCgCawFbvvwasryjkcCiY1PMbsdTkmF8juCF5vqZxeKlfSeXKK3/pub?gid=1757609689&single=true&output=csv',
};

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sheet = String((req.query && req.query.sheet) || '').toLowerCase();
  const targetUrl = FIXED_CSV_URLS[sheet];

  if (!targetUrl) {
    return res.status(400).json({ error: 'Invalid sheet parameter. Use "ir_public" or "supply".' });
  }

  try {
    const upstream = await fetch(targetUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'SupplyRadar/1.0',
        Accept: 'text/csv,text/plain,*/*',
      },
    });

    if (!upstream.ok) {
      console.error('Upstream CSV error', {
        sheet,
        status: upstream.status,
        finalUrl: upstream.url || targetUrl,
      });
      return res.status(502).json({
        error: `Upstream Google Sheets returned HTTP ${upstream.status}`,
      });
    }

    const csvText = await upstream.text();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(csvText);
  } catch (err) {
    console.error('Failed to fetch upstream CSV', {
      sheet,
      targetUrl,
      error: err && err.message ? err.message : String(err),
      cause: err && err.cause ? String(err.cause) : undefined,
    });
    return res.status(502).json({
      error: 'Failed to fetch published CSV from Google Sheets.',
    });
  }
}
