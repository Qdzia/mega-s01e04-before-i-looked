import { describe, expect, it } from 'vitest';
import { readNight } from '../src/digest/reader.js';

describe('readNight', () => {
  it('aggregates the 2026-10-28 fixture and counts its malformed line', () => {
    const digest = readNight('runs', '2026-10-28');

    expect(digest.rows).toHaveLength(5);
    expect(digest.malformedLines).toBe(1);

    const sync = digest.rows.find((row) => row.job === 'lane/sync');
    expect(sync).toEqual({
      job: 'lane/sync',
      owner: 'rook',
      runs: 8,
      retries: 1,
      lastStatus: 'ok',
      lastError: 'lock held',
      firstAt: '2026-10-28T23:00:06+01:00',
      lastAt: '2026-10-29T05:00:04+01:00',
    });
  });

  it('preserves a null owner instead of dropping the job', () => {
    const { rows } = readNight('runs', '2026-10-28');

    expect(rows.find((row) => row.job === 'digest/render')).toMatchObject({
      job: 'digest/render',
      owner: null,
      runs: 1,
    });
  });
});
