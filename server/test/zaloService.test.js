import assert from 'node:assert/strict';
import test from 'node:test';
import { splitMessage } from '../src/services/zaloService.js';

test('splitMessage returns single chunk for short or empty text', () => {
  assert.deepEqual(splitMessage(''), ['']);
  assert.deepEqual(splitMessage('hello'), ['hello']);
});

test('splitMessage splits along newline when possible', () => {
  const part1 = 'a'.repeat(15);
  const part2 = 'b'.repeat(10);
  const chunks = splitMessage(`${part1}\n${part2}`, 20);
  assert.deepEqual(chunks, [part1, part2]);
});

test('splitMessage hard-splits when no whitespace exists', () => {
  const chunks = splitMessage('x'.repeat(25), 10);
  assert.deepEqual(chunks, ['x'.repeat(10), 'x'.repeat(10), 'x'.repeat(5)]);
});
