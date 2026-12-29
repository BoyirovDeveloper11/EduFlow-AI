import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateMaximumAiRequestCost } from '../src/lib/ai-budget.js';

const pricing = { input: 0.1, output: 0.5 };

test('AI budget estimate includes a conservative minimum input allowance', () => {
  const cost = estimateMaximumAiRequestCost('', '', 0, pricing);
  assert.equal(cost, 0.0000512);
});

test('AI budget estimate increases with prompt length', () => {
  const short = estimateMaximumAiRequestCost('system', 'hello', 100, pricing);
  const long = estimateMaximumAiRequestCost('system instructions', 'x'.repeat(5_000), 100, pricing);
  assert.ok(long > short);
});

test('AI budget estimate includes the configured output-token ceiling', () => {
  const smaller = estimateMaximumAiRequestCost('system', 'hello', 100, pricing);
  const larger = estimateMaximumAiRequestCost('system', 'hello', 1_000, pricing);
  assert.ok(larger > smaller);
});

test('AI budget estimate handles non-ASCII prompt content using UTF-8 byte length', () => {
  const latin = estimateMaximumAiRequestCost('', 'hello', 100, pricing);
  const uzbek = estimateMaximumAiRequestCost('', 'Assalomu alaykum, o‘quv markazi', 100, pricing);
  assert.ok(uzbek >= latin);
});

test('AI budget estimate reserves for the UTF-8 byte-length upper bound', () => {
  const small = estimateMaximumAiRequestCost('', 'short', 100, pricing);
  const large = estimateMaximumAiRequestCost('', 'x'.repeat(2_000), 100, pricing);
  assert.ok(large > small);
});
