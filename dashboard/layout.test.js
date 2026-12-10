import test from 'node:test';
import assert from 'node:assert/strict';
import { placeMachine, moveMachine } from './layout.js';

test('placement respects occupancy and floor boundaries without mutating the saved layout', () => {
  const saved = [];
  const layout = placeMachine(saved, 'conveyor', 0, 0, 12, 8, 'a');
  assert.equal(saved.length, 0);
  assert.equal(layout[0].type, 'conveyor');
  assert.throws(() => placeMachine(layout, 'press', 0, 0, 12, 8, 'b'), /already/);
  for (const [x, y] of [[-1, 0], [12, 0], [0, 8], [0.5, 0]])
    assert.throws(() => placeMachine(layout, 'press', x, y, 12, 8, 'b'), /inside/);
});

test('moving preserves machine identity and settings and rejects collisions', () => {
  const initial = [
    { id: 'a', type: 'press', x: 0, y: 0, rotation: 90, label: 'Press A' },
    { id: 'b', type: 'storage', x: 1, y: 0, rotation: 0, label: 'Parts' },
  ];
  assert.throws(() => moveMachine(initial, 'a', 1, 0, 12, 8), /already/);
  const moved = moveMachine(initial, 'a', 2, 3, 12, 8);
  assert.deepEqual(moved[0], { ...initial[0], x: 2, y: 3 });
  assert.equal(initial[0].x, 0);
  assert.throws(() => moveMachine(initial, 'missing', 2, 3, 12, 8), /Select/);
});
