import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const tempDirs: string[] = [];

function makeRunsDir(files: Record<string, string>) {
  const root = mkdtempSync(join(process.cwd(), '.digest-api-test-'));
  tempDirs.push(root);
  const runsDir = join(root, 'runs');
  mkdirSync(runsDir);
  for (const [night, content] of Object.entries(files)) {
    writeFileSync(join(runsDir, `${night}.jsonl`), content);
  }
  return runsDir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const baseConfig = { adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60 };

describe('digest JSON API', () => {
  it('returns reader rows as JSON sorted by job', async () => {
    const runsDir = makeRunsDir({
      '2026-10-28': [
        JSON.stringify({ at: '2026-10-28T08:00:00+01:00', job: 'zeta', status: 'ok', owner: 'sam' }),
        JSON.stringify({ at: '2026-10-28T08:01:00+01:00', job: 'alpha', status: 'retry', owner: null }),
      ].join('\n'),
    });
    const response = await createApp({ ...baseConfig, runsDir }).request('/api/digest/2026-10-28');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual([
      {
        job: 'alpha', owner: null, runs: 1, retries: 1, lastStatus: 'retry', lastError: null,
        firstAt: '2026-10-28T08:01:00+01:00', lastAt: '2026-10-28T08:01:00+01:00',
      },
      {
        job: 'zeta', owner: 'sam', runs: 1, retries: 0, lastStatus: 'ok', lastError: null,
        firstAt: '2026-10-28T08:00:00+01:00', lastAt: '2026-10-28T08:00:00+01:00',
      },
    ]);
  });

  it('returns an empty array for an empty night', async () => {
    const runsDir = makeRunsDir({ '2026-10-28': '' });
    const response = await createApp({ ...baseConfig, runsDir }).request('/api/digest/2026-10-28');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it('returns 404 when the night file is missing', async () => {
    const runsDir = makeRunsDir({});
    const response = await createApp({ ...baseConfig, runsDir }).request('/api/digest/2026-10-28');

    expect(response.status).toBe(404);
  });

  it('returns the same ordered fixture rows as the reader', async () => {
    const response = await createApp({ ...baseConfig, runsDir: 'runs' }).request('/api/digest/2026-10-28');
    const rows = (await response.json()) as { job: string }[];

    expect(response.status).toBe(200);
    expect(rows.map((row) => row.job)).toEqual(['digest/render', 'fixtures/refresh', 'lane/sync', 'notes/backup', 'rig/rotate-logs']);
  });
});
