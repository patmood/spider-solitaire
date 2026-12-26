import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../public/js/game.js';

test('a fresh game deals two copies of every card across ten columns and five stock rows', () => {
  const { columns, stock, completed } = new Game().board;
  assert.deepEqual(columns.map(column => column.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
  assert.equal(stock.length, 50);
  assert.equal(completed, 0);
  assert.ok(columns.every(column => column.at(-1) > 0 && column.slice(0, -1).every(rank => rank < 0)));
  const cards = [...columns.flat().map(Math.abs), ...stock];
  assert.deepEqual(cards.sort((a, b) => a - b), Array.from({ length: 104 }, (_, i) => Math.floor(i / 2) + 1));
});

test('undo restores exact boards across a move and deal that both clear runs and expose cards', () => {
  const kingToTwo = king => Array.from({ length: 12 }, (_, i) => king - i);
  const initial = {
    columns: [[-4, 27], [-18, ...kingToTwo(39)], [-7, ...kingToTwo(26)], [-48, ...kingToTwo(52)], [7], [8], [4], [3], [6], [2]],
    stock: [11, 2, 14, 40, 6, 13, 5, 10, 8, 9, 2, 13, 11, 4, 7, 1, 9, 6, 10, 5],
    completed: 0,
  };
  const original = structuredClone(initial);
  const game = new Game(initial);
  assert.equal(game.move(0, 0, 1), false); // Face down.
  assert.equal(game.move(0, 1, 4), false); // Wrong rank.
  assert.equal(game.moves, 0);

  assert.equal(game.move(0, 1, 1), true);
  assert.equal(game.board.completed, 1);
  assert.deepEqual(game.board.columns.slice(0, 2), [[4], [18]]);
  const afterMove = structuredClone(game.board);

  assert.equal(game.deal(), true);
  assert.equal(game.board.completed, 3);
  assert.deepEqual(game.board.columns.slice(0, 4), [[4, 11], [18, 2], [7], [48]]);
  assert.deepEqual(game.board.stock, original.stock.slice(10));
  assert.equal(game.moves, 2);

  const restored = Game.restore(game.save());
  assert.deepEqual(restored.board, game.board);
  assert.equal(restored.moves, 2);
  assert.equal(restored.undo(), true);
  assert.deepEqual(restored.board, afterMove);
  assert.equal(restored.undo(), true);
  assert.deepEqual(restored.board, original);
  assert.equal(restored.undo(), false);
  assert.equal(restored.moves, 0);
});

test('different suits can stack by rank but cannot move together or clear a run', () => {
  const hearts = Array.from({ length: 12 }, (_, i) => 39 - i);
  const game = new Game({ columns: [[40], hearts, [], [14, 13]], stock: [], completed: 0 });
  assert.equal(game.move(3, 0, 2), false); // Adjacent IDs across suits are not a run.
  assert.equal(game.move(0, 0, 1), true); // Diamond ace onto heart two.
  assert.deepEqual(game.board.columns[1], [...hearts, 40]);
  assert.equal(game.board.completed, 0);
  assert.equal(game.move(1, 11, 2), false); // Both cards are red, but their suits differ.
  assert.equal(game.move(1, 12, 2), true);
  assert.deepEqual(game.board.columns[2], [40]);
});

test('a descending stack can move to an empty column and rejected deals do not consume undo', () => {
  const initial = { columns: [[-8, 6, 5], [], [7]], stock: [1], completed: 0 };
  const game = new Game(initial);
  assert.equal(game.deal(), false);
  assert.equal(game.move(0, 1, 1), true);
  assert.deepEqual(game.board.columns, [[8], [6, 5], [7]]);
  assert.equal(game.moves, 1);
  assert.equal(game.undo(), true);
  assert.deepEqual(game.board.columns, [[-8, 6, 5], [], [7]]);
  assert.equal(game.undo(), false);
});

test('auto-move prefers the longest same-suit run and can clear it', () => {
  const hearts = Array.from({ length: 12 }, (_, i) => 39 - i);
  const initial = { columns: [[-4, 27], [1], [41], [28], [-18, ...hearts]], stock: [], completed: 0 };
  const game = new Game(initial);
  assert.equal(game.autoMove(0, 1), true);
  assert.deepEqual(game.board.columns, [[4], [1], [41], [28], [18]]);
  assert.equal(game.board.completed, 1);
  assert.equal(game.undo(), true);
  assert.deepEqual(game.board, initial);
});

test('a tap sends a run to an empty column ahead of same-suit and mixed-suit landings', () => {
  const initial = { columns: [[-8, 6, 5], [7], [33], []], stock: [], completed: 0 };
  const game = new Game(initial);
  assert.equal(game.autoMove(0, 0), false);
  assert.equal(game.autoMove(0, 1), true);
  assert.deepEqual(game.board.columns, [[8], [7], [33], [6, 5]]);
  assert.equal(game.autoMove(0, 0), false);
  assert.equal(game.moves, 1);
  assert.equal(game.undo(), true);
  assert.deepEqual(game.board, initial);
});

test('a hint builds a same-suit run without changing undo history and preserves space when revealing', () => {
  const game = new Game({ columns: [[-7, 6, 5], [33], [13]], stock: [], completed: 0 });
  assert.equal(game.autoMove(0, 1), true);
  assert.deepEqual(game.board.columns, [[7], [33, 6, 5], [13]]);
  const saved = game.save();
  assert.deepEqual(game.hint(), { from: 1, start: 1, to: 0 });
  assert.equal(game.save(), saved);

  const withSpace = new Game({ columns: [[-7, 6, 5], [], [33]], stock: [], completed: 0 });
  assert.deepEqual(withSpace.hint(), { from: 0, start: 1, to: 2 });
  assert.equal(withSpace.autoMove(0, 1), true);
  assert.deepEqual(withSpace.board.columns, [[7], [6, 5], [33]]);
});

test('a hint skips run-breaking and neutral moves on the reported board', () => {
  // Preserve the visible cards and lengths from the screenshot; hidden identities don't affect Hint.
  const game = new Game({ columns: [
    [-1, -1, -1, -1, -1, 26, 38, 37, 36, 35], [-1, -1, 51, 52, 51, 24, 49, 48, 47, 46],
    [-1, -1, -1, -1, 29, 15, 27], [-1, -1, -1, 24, 23, 35, 33, 32, 31], [20, 44],
    [-1, -1, -1, 1], [-1, -1, 40, 5], [-1, -1, -1, -1, 7, 6, 5, 4, 3, 2, 27], [-1, -1, -1, 44, 7], [12, 11],
  ], stock: Array(40).fill(1), completed: 0 });
  assert.equal(game.canMove(0, 8, 9), true); // 10♥–9♥ onto J♠ is legal but breaks the heart run.
  assert.equal(game.hint(), undefined);
  assert.equal(game.deal(), true);
});

test('a hint prefers completing a run to uncovering a card earlier on the board', () => {
  const hearts = Array.from({ length: 12 }, (_, i) => 39 - i);
  const game = new Game({ columns: [[-4, 6], [7], [27], hearts, []], stock: [], completed: 0 });
  const saved = game.save();
  assert.deepEqual(game.hint(), { from: 2, start: 0, to: 3 });
  assert.equal(game.save(), saved);
  assert.equal(game.move(2, 0, 3), true);
  assert.equal(game.board.completed, 1);
});

test('undo keeps the full history even after 1,001 moves', () => {
  const game = new Game({ columns: [[13], []], stock: [], completed: 0 });
  for (let i = 0; i < 1001; i++) assert.equal(game.move(i % 2, 0, 1 - i % 2), true);
  for (let i = 1001; i > 0; i--) {
    assert.equal(game.moves, i);
    assert.equal(game.undo(), true);
    assert.deepEqual(game.board.columns, i % 2 ? [[13], []] : [[], [13]]);
  }
  assert.equal(game.undo(), false);
});
