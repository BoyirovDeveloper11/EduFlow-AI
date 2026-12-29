import test from 'node:test';
import assert from 'node:assert/strict';
import { startOfDayInTimeZone } from '../src/lib/timezone.js';

test('start of day follows the organization timezone rather than UTC date', () => {
  const now = new Date('2026-12-27T21:30:00.000Z');
  assert.equal(startOfDayInTimeZone(now, 'Asia/Tashkent').toISOString(), '2026-12-27T19:00:00.000Z');
});

test('start of day handles dates earlier in the Tashkent calendar day', () => {
  const now = new Date('2026-12-27T04:00:00.000Z');
  assert.equal(startOfDayInTimeZone(now, 'Asia/Tashkent').toISOString(), '2026-12-26T19:00:00.000Z');
});

test('invalid legacy timezone falls back to UTC midnight without throwing', () => {
  const now = new Date('2026-12-27T21:30:00.000Z');
  assert.equal(startOfDayInTimeZone(now, 'Not/A_Timezone').toISOString(), '2026-12-27T00:00:00.000Z');
});
