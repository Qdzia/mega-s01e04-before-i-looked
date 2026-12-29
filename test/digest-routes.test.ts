import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const config = {
  adapter: 'shim',
  installed: '2026-10-29T14:06:00+01:00',
  beatEverySeconds: 60,
};
const tempDirs: string[] = [];

function makeRunsDir(content?: string) {
  const root = mkdtempSync(join(process.cwd(), '.digest-routes-test-'));
  tempDirs.push(root);
  const runsDir = join(root, 'runs');
  mkdirSync(runsDir);
  if (content !== undefined) writeFileSync(join(runsDir, '2026-10-28.jsonl'), content);
  return runsDir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('digest routes', () => {
  it('returns matching rows in job order and ignores malformed lines', async () => {
    const runsDir = makeRunsDir([
      '{malformed line',
      JSON.stringify({ at: '2026-10-28T08:00:00+01:00', job: 'zeta', status: 'ok', owner: 'sam' }),
      JSON.stringify({ at: '2026-10-28T08:01:00+01:00', job: 'alpha', status: 'retry', owner: null }),
      JSON.stringify({ at: '2026-10-28T08:02:00+01:00', job: 'alpha', status: 'fail', owner: null, error: 'connection reset' }),
    ].join('\n'));
    const app = createApp({ ...config, runsDir });
    const [pageResponse, apiResponse] = await Promise.all([
      app.request('/digest/2026-10-28'),
      app.request('/api/digest/2026-10-28'),
    ]);
    const html = await pageResponse.text();
    const rows = await apiResponse.json();

    expect(pageResponse.status).toBe(200);
    expect(apiResponse.status).toBe(200);
    expect(rows).toEqual([
      {
        job: 'alpha', owner: null, runs: 2, retries: 1, lastStatus: 'fail', lastError: 'connection reset',
        firstAt: '2026-10-28T08:01:00+01:00', lastAt: '2026-10-28T08:02:00+01:00',
      },
      {
        job: 'zeta', owner: 'sam', runs: 1, retries: 0, lastStatus: 'ok', lastError: null,
        firstAt: '2026-10-28T08:00:00+01:00', lastAt: '2026-10-28T08:00:00+01:00',
      },
    ]);
    expect(html.indexOf('⚠ alpha')).toBeLessThan(html.indexOf('zeta'));
    expect(html).toContain('connection reset');
    expect(html).toContain('—');
  });

  it('returns an empty representation from both routes', async () => {
    const app = createApp({ ...config, runsDir: makeRunsDir('') });
    const [pageResponse, apiResponse] = await Promise.all([
      app.request('/digest/2026-10-28'),
      app.request('/api/digest/2026-10-28'),
    ]);

    expect(pageResponse.status).toBe(200);
    expect(await pageResponse.text()).toContain('nothing ran');
    expect(apiResponse.status).toBe(200);
    expect(await apiResponse.json()).toEqual([]);
  });

  it('returns 404 from both routes when the night file is missing', async () => {
    const app = createApp({ ...config, runsDir: makeRunsDir() });
    const [pageResponse, apiResponse] = await Promise.all([
      app.request('/digest/2026-10-28'),
      app.request('/api/digest/2026-10-28'),
    ]);

    expect(pageResponse.status).toBe(404);
    expect(apiResponse.status).toBe(404);
  });
});
