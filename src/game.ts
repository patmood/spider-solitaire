// Card IDs 1–52 group the 13 ranks by suit. Negative IDs are face down.
type Board = {
  readonly columns: readonly (readonly number[])[];
  readonly stock: readonly number[];
  readonly completed: number;
};

function isBoard(value: unknown): value is Board {
  if (!value || typeof value !== 'object') return false;
  const { columns, stock, completed } = value as Board;
  const isCard = (card: number) => Number.isInteger(card) && card !== 0 && Math.abs(card) <= 52;
  return Array.isArray(columns) && columns.length === 10 &&
    columns.every(column => Array.isArray(column) && column.every(isCard)) &&
    Array.isArray(stock) && stock.length <= 50 && stock.length % 10 === 0 && stock.every(card => card > 0 && isCard(card)) &&
    Number.isInteger(completed) && completed >= 0 && completed <= 8;
}

export const rankOf = (card: number): number => (card - 1) % 13 + 1;
export const suitOf = (card: number): number => Math.floor((card - 1) / 13);

function newBoard(): Board {
  const deck = Array.from({ length: 104 }, (_, i) => i % 52 + 1);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  const columns = Array.from({ length: 10 }, () => [] as number[]);
  for (let i = 0; i < 54; i++) columns[i % 10].push(-deck[i]);
  for (const column of columns) column[column.length - 1] *= -1;
  return { columns, stock: deck.slice(54), completed: 0 };
}

export function isRun(column: readonly number[], start: number): boolean {
  const first = column[start];
  // Stop at the suit's ace even though the next lower ID is another suit's king.
  return first > 0 && column.length - start <= rankOf(first) &&
    column.slice(start + 1).every((card, i) => card === first - i - 1);
}

export class Game {
  #board: Board;
  #history: Board[] = [];

  constructor(board = newBoard()) {
    this.#board = board;
  }

  get board(): Board { return this.#board; }
  get moves(): number { return this.#history.length; }

  save(): string {
    return JSON.stringify({ version: 1, board: this.#board, history: this.#history });
  }

  static restore(save: string): Game | undefined {
    try {
      const data = JSON.parse(save);
      if (data?.version !== 1 || !isBoard(data.board) || !Array.isArray(data.history) || !data.history.every(isBoard)) return;
      const game = new Game(data.board);
      game.#history = data.history;
      return game;
    } catch {
      return;
    }
  }

  canMove(from: number, start: number, to: number): boolean {
    const { columns } = this.#board;
    const source = columns[from];
    const top = columns[to].at(-1);
    return from !== to && isRun(source, start) &&
      (top === undefined || rankOf(top) === rankOf(source[start]) + 1);
  }

  move(from: number, start: number, to: number): boolean {
    if (!this.canMove(from, start, to)) return false;
    const columns = this.#board.columns.map(column => [...column]);
    columns[to].push(...columns[from].splice(start));
    this.#apply(columns, this.#board.stock);
    return true;
  }

  #destination(from: number, start: number): number {
    const { columns } = this.#board;
    if (!isRun(columns[from], start)) return -1;
    const suit = suitOf(columns[from][start]);
    let best = -1;
    let bestScore = -1;
    for (const [to, column] of columns.entries()) {
      if (!this.canMove(from, start, to)) continue;
      const top = column.at(-1);
      if (top === undefined) return to;
      // With no empty column, prefer extending the longest same-suit run.
      const score = suitOf(top) !== suit ? 1 :
        1 + column.length - column.findIndex((_, i) => isRun(column, i));
      if (score > bestScore) {
        best = to;
        bestScore = score;
      }
    }
    return best;
  }

  autoMove(from: number, start: number): boolean {
    const to = this.#destination(from, start);
    return to >= 0 && this.move(from, start, to);
  }

  hint(): { from: number; start: number; to: number } | undefined {
    const { columns } = this.#board;
    let best: { from: number; start: number; to: number } | undefined;
    let bestScore = 0;
    for (const [from, column] of columns.entries()) {
      for (let start = 0; start < column.length; start++) {
        if (!isRun(column, start)) continue;
        const card = column[start];
        const above = column[start - 1];
        const splits = rankOf(card) < 13 && above === card + 1;
        for (const [to, target] of columns.entries()) {
          if (!this.canMove(from, start, to)) continue;
          const top = target.at(-1);
          const joins = top !== undefined && suitOf(top) === suitOf(card);
          const moving = column.length - start;
          const clears = joins && isRun(target, target.length - (13 - moving));
          // Favor clears, reveals, net empty columns, then net same-suit links.
          const score = (clears ? 8 : 0) + (above < 0 ? 4 : 0) +
            2 * (Number(start === 0) - Number(top === undefined)) + Number(joins) - Number(splits);
          if (score > bestScore) {
            best = { from, start, to };
            bestScore = score;
          }
        }
      }
    }
    return best;
  }

  deal(): boolean {
    const { columns, stock } = this.#board;
    if (!stock.length || columns.some(column => !column.length)) return false;
    this.#apply(columns.map((column, i) => [...column, stock[i]]), stock.slice(10));
    return true;
  }

  undo(): boolean {
    const previous = this.#history.pop();
    if (!previous) return false;
    this.#board = previous;
    return true;
  }

  #apply(columns: number[][], stock: readonly number[]): void {
    let completed = this.#board.completed;
    for (const column of columns) {
      while (column.length) {
        const top = column.length - 1;
        column[top] = Math.abs(column[top]);
        const start = column.length - 13;
        if (!isRun(column, start)) break;
        column.length = start;
        completed++;
      }
    }
    this.#history.push(this.#board);
    this.#board = { columns, stock, completed };
  }
}
