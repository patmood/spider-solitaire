import { Game, isRun } from './game.js';

const board = document.querySelector<HTMLDivElement>('#board')!;
const undo = document.querySelector<HTMLButtonElement>('#undo')!;
const deal = document.querySelector<HTMLButtonElement>('#deal')!;
const newGame = document.querySelector<HTMLButtonElement>('#new-game')!;
const dialog = document.querySelector<HTMLDialogElement>('#confirm-game')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const runs = document.querySelector<HTMLElement>('#runs')!;
const moves = document.querySelector<HTMLElement>('#moves')!;
const stock = document.querySelector<HTMLElement>('#stock')!;
const rankNames = ['', 'Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
const rankLabels = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const ready = 'Tap a card, then tap a column to move it.';

let game = new Game();
let selected: { column: number; start: number } | undefined;

function render(message = ready): void {
  const state = game.board;
  const active = document.activeElement;
  const focusedColumn = active?.closest<HTMLElement>('.column')?.dataset.column;
  const focusedIndex = active instanceof HTMLButtonElement ? active.dataset.index : undefined;

  board.replaceChildren(...state.columns.map((column, i) => {
    const pile = document.createElement('div');
    const target = selected && game.canMove(selected.column, selected.start, i);
    pile.className = 'column' + (target ? ' target' : '');
    pile.dataset.column = String(i);
    pile.setAttribute('role', 'group');
    pile.setAttribute('aria-label', `Column ${i + 1}`);

    if (!column.length) {
      const slot = document.createElement('button');
      slot.className = 'slot';
      slot.type = 'button';
      slot.dataset.index = '-1';
      slot.setAttribute('aria-label', `Empty column ${i + 1}`);
      slot.textContent = '♠';
      pile.append(slot);
    }

    column.forEach((rank, index) => {
      if (rank < 0) {
        const back = document.createElement('div');
        back.className = 'back';
        back.setAttribute('aria-hidden', 'true');
        pile.append(back);
        return;
      }

      const card = document.createElement('button');
      const picked = selected?.column === i && index >= selected.start;
      card.className = 'card' + (picked ? ' selected' : '');
      card.type = 'button';
      card.dataset.index = String(index);
      card.setAttribute('aria-label', `${rankNames[rank]} of spades${index === column.length - 1 ? ', top card' : ''}`);
      card.setAttribute('aria-pressed', String(picked));
      card.innerHTML = `<span class="corner" aria-hidden="true">${rankLabels[rank]}<span>♠</span></span><span class="pip" aria-hidden="true">♠</span>`;
      pile.append(card);
    });
    return pile;
  }));

  if (focusedColumn !== undefined) {
    const pile = board.children[Number(focusedColumn)];
    const next = pile.querySelector<HTMLButtonElement>(`[data-index="${focusedIndex}"]`) ?? pile.querySelector<HTMLButtonElement>('button:last-child');
    next?.focus({ preventScroll: true });
  }

  runs.textContent = `${state.completed} / 8`;
  moves.textContent = String(game.moves);
  stock.textContent = String(state.stock.length / 10);
  deal.setAttribute('aria-label', `Deal, ${stock.textContent} rows left`);
  undo.disabled = game.moves === 0;
  deal.disabled = state.stock.length === 0;
  status.textContent = state.completed === 8 ? 'You won! All eight runs are complete.' : message;
}

function afterAction(previous: number, message: string): void {
  selected = undefined;
  const count = game.board.completed - previous;
  render(count ? `${count === 1 ? 'One run' : `${count} runs`} completed.` : message);
}

board.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const card = event.target.closest<HTMLButtonElement>('button[data-index]');
  if (!card) return;
  const column = Number(card.closest<HTMLElement>('.column')!.dataset.column);
  const start = Number(card.dataset.index);
  const previous = game.board.completed;
  if (selected && game.move(selected.column, selected.start, column)) {
    afterAction(previous, ready);
  } else if (selected?.column === column && selected.start === start) {
    selected = undefined;
    render();
  } else if (isRun(game.board.columns[column], start)) {
    selected = { column, start };
    render('Tap a highlighted column to move the selection.');
    if (!board.querySelector('.target')) status.textContent = 'No place for that run. Try another card.';
  } else {
    status.textContent = 'Choose a descending run or a top card.';
  }
});

undo.addEventListener('click', () => {
  if (!game.undo()) return;
  selected = undefined;
  render(game.moves ? 'Undid the last move.' : 'Back to the starting layout.');
});

deal.addEventListener('click', () => {
  const previous = game.board.completed;
  if (game.deal()) afterAction(previous, 'Dealt one card to each column.');
  else status.textContent = 'Fill every empty column before dealing.';
});

function startGame(): void {
  game = new Game();
  selected = undefined;
  render();
}

newGame.addEventListener('click', () => {
  if (game.moves) {
    dialog.returnValue = '';
    dialog.showModal();
  } else startGame();
});

dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'new') startGame();
});

render();
