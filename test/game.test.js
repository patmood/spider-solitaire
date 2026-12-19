import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../public/js/game.js';

test('a fresh game has ten columns and five stock rows from eight one-suit sets', () => {
  const { columns, stock, completed } = new Game().board;
  assert.deepEqual(columns.map(column => column.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
  assert.equal(stock.length, 50);
  assert.equal(completed, 0);
  assert.ok(columns.every(column => column.at(-1) > 0 && column.slice(0, -1).every(rank => rank < 0)));
  const ranks = [...columns.flat().map(Math.abs), ...stock];
  assert.deepEqual(ranks.sort((a, b) => a - b), Array.from({ length: 104 }, (_, i) => Math.floor(i / 8) + 1));
});

test('undo restores exact boards across a move and deal that both clear runs and expose cards', () => {
  const kingToTwo = [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
  const initial = {
    columns: [[-4, 1], [-5, ...kingToTwo], [-7, ...kingToTwo], [-9, ...kingToTwo], [7], [8], [4], [3], [6], [2]],
    stock: [11, 2, 1, 1, 6, 13, 5, 10, 8, 9, 2, 13, 11, 4, 7, 1, 9, 6, 10, 5],
    completed: 0,
  };
  const original = structuredClone(initial);
  const game = new Game(initial);
  assert.equal(game.move(0, 0, 1), false); // Face down.
  assert.equal(game.move(0, 1, 4), false); // Wrong rank.
  assert.equal(game.moves, 0);

  assert.equal(game.move(0, 1, 1), true);
  assert.equal(game.board.completed, 1);
  assert.deepEqual(game.board.columns.slice(0, 2), [[4], [5]]);
  const afterMove = structuredClone(game.board);

  assert.equal(game.deal(), true);
  assert.equal(game.board.completed, 3);
  assert.deepEqual(game.board.columns.slice(0, 4), [[4, 11], [5, 2], [7], [9]]);
  assert.deepEqual(game.board.stock, original.stock.slice(10));
  assert.equal(game.moves, 2);

  assert.equal(game.undo(), true);
  assert.deepEqual(game.board, afterMove);
  assert.equal(game.undo(), true);
  assert.deepEqual(game.board, original);
  assert.equal(game.undo(), false);
  assert.equal(game.moves, 0);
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
