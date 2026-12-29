import { Hono } from 'hono';
import type { RigConfig } from '../config.js';
import { readNight } from './reader.js';
import type { DigestRow } from './types.js';

export function createDigestApi(config: RigConfig) {
  const app = new Hono();

  app.get('/:night', (c) => {
    let rows: DigestRow[];
    try {
      rows = readNight(config.runsDir, c.req.param('night')).rows;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
        return c.json({ error: 'Night not found' }, 404);
      }
      throw error;
    }

    return c.json(rows.sort((left, right) => left.job.localeCompare(right.job)));
  });

  return app;
}
