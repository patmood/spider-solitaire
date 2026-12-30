import { Game, isRun, rankOf, suitOf } from './game.js';
import { enableUpdates } from './updates.js';

const board = document.querySelector<HTMLDivElement>('#board')!;
const undo = document.querySelector<HTMLButtonElement>('#undo')!;
const deal = document.querySelector<HTMLButtonElement>('#deal')!;
const newGame = document.querySelector<HTMLButtonElement>('#new-game')!;
const dialog = document.querySelector<HTMLDialogElement>('#confirm-game')!;
const rules = document.querySelector<HTMLDialogElement>('#rules')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const runs = document.querySelector<HTMLElement>('#runs')!;
const moves = document.querySelector<HTMLElement>('#moves')!;
const stock = document.querySelector<HTMLElement>('#stock')!;
const dealLabel = document.querySelector<HTMLElement>('#deal-label')!;
const stockCards = deal.querySelectorAll<HTMLElement>('.stock-stack > span');
const saveWarning = document.querySelector<HTMLElement>('#save-warning')!;
const saveKey = `spider-solitaire:${new URL('../', import.meta.url).pathname}`;
const rankNames = ['', 'Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
const rankLabels = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const suits = [
  { name: 'spades', symbol: '♠', red: false, path: 'M12 0C8 6 1 9 1 15a6 6 0 0 0 10 4c-.4 2-1.4 4-3 5h8c-1.6-1-2.6-3-3-5a6 6 0 0 0 10-4C23 9 16 6 12 0Z' },
  { name: 'clubs', symbol: '♣', red: false, path: 'M12 0a6 6 0 0 0-5 9A6 6 0 1 0 11 19c-.4 2-1.4 4-3 5h8c-1.6-1-2.6-3-3-5a6 6 0 1 0 4-10 6 6 0 0 0-5-9Z' },
  { name: 'hearts', symbol: '♥', red: true, path: 'M12 23C9 19 0 13 0 7a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 6-9 12-12 16Z' },
  { name: 'diamonds', symbol: '♦', red: true, path: 'M12 0 23 12 12 24 1 12Z' },
];
const ready = 'Tap to move, or drag to choose a column.';

let game = loadGame();
let selected: { column: number; start: number } | undefined;
let drag: {
  pointer: number;
  column: number;
  start: number;
  x: number;
  y: number;
  bounds: DOMRect;
  preview?: HTMLDivElement;
} | undefined;

function loadGame(): Game {
  try { return Game.restore(localStorage.getItem(saveKey) ?? '') ?? new Game(); }
  catch { return new Game(); }
}

function saveGame(): boolean {
  try {
    localStorage.setItem(saveKey, game.save());
    saveWarning.hidden = true;
    return true;
  } catch {
    saveWarning.hidden = false;
    return false;
  }
}

function render(message = ready, suggestion?: ReturnType<Game['hint']> | 'deal'): void {
  const state = game.board;
  const hint = suggestion === 'deal' ? undefined : suggestion;
  const active = document.activeElement;
  const focusedColumn = active?.closest<HTMLElement>('.column')?.dataset.column;
  const focusedIndex = active instanceof HTMLButtonElement ? active.dataset.index : undefined;

  board.replaceChildren(...state.columns.map((column, i) => {
    const pile = document.createElement('div');
    const target = selected && game.canMove(selected.column, selected.start, i);
    pile.className = 'column' + (target ? ' target' : '') + (hint?.to === i ? ' hint-destination' : '');
    pile.dataset.column = String(i);
    pile.setAttribute('role', 'group');
    pile.setAttribute('aria-label', `Column ${i + 1}`);

    if (!column.length) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      pile.setAttribute('aria-label', `Empty column ${i + 1}`);
      slot.setAttribute('aria-hidden', 'true');
      slot.textContent = '♠';
      pile.append(slot);
    }

    column.forEach((id, index) => {
      if (id < 0) {
        const back = document.createElement('div');
        back.className = 'back';
        back.setAttribute('aria-hidden', 'true');
        pile.append(back);
        return;
      }

      const card = document.createElement('button');
      const picked = selected?.column === i && index >= selected.start;
      const rank = rankOf(id);
      const suit = suits[suitOf(id)];
      const hinted = hint?.from === i && index >= hint.start;
      card.className = 'card' + (suit.red ? ' red' : '') + (picked ? ' selected' : '') + (hinted ? ' hint-source' : '');
      card.type = 'button';
      card.dataset.index = String(index);
      card.setAttribute('aria-label', `${rankNames[rank]} of ${suit.name}${index === column.length - 1 ? ', top card' : ''}`);
      const symbol = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${suit.path}"/></svg>`;
      card.innerHTML = `<span class="corner" aria-hidden="true"><span${rank === 10 ? ' class="wide-rank"' : ''}>${rankLabels[rank]}</span><span class="suit">${symbol}</span></span><span class="pip" aria-hidden="true">${suit.symbol}</span>`;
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
  const rows = state.stock.length / 10;
  stock.textContent = String(rows);
  dealLabel.textContent = rows ? 'Deal' : 'Stock empty';
  stockCards.forEach((card, i) => { card.hidden = i >= rows; });
  deal.setAttribute('aria-label', rows ? `Deal, ${rows} ${rows === 1 ? 'row' : 'rows'} left` : 'Stock empty');
  undo.disabled = game.moves === 0;
  deal.disabled = state.stock.length === 0;
  deal.classList.toggle('hint-source', suggestion === 'deal');
  status.textContent = state.completed === 8 ? 'You won! All eight runs are complete.' : message;
}

function afterAction(previous: number, message: string): void {
  selected = undefined;
  saveGame();
  const count = game.board.completed - previous;
  render(count ? `${count === 1 ? 'One run' : `${count} runs`} completed.` : message);
}

function destination(event: PointerEvent): HTMLElement | null {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.column.target') ?? null;
}

board.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || drag || !(event.target instanceof Element)) return;
  const card = event.target.closest<HTMLButtonElement>('.card');
  if (!card) return;
  const column = Number(card.closest<HTMLElement>('.column')!.dataset.column);
  const start = Number(card.dataset.index);
  if (!isRun(game.board.columns[column], start)) return;
  drag = { pointer: event.pointerId, column, start, x: event.clientX, y: event.clientY, bounds: card.getBoundingClientRect() };
  card.setPointerCapture(event.pointerId);
});

board.addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.pointer) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.preview) {
    if (Math.hypot(dx, dy) < 6) return;
    board.setPointerCapture(event.pointerId);
    selected = { column: drag.column, start: drag.start };
    render('Drop on a highlighted column.');
    const preview = document.createElement('div');
    preview.className = 'drag-preview';
    preview.inert = true;
    preview.style.width = `${drag.bounds.width}px`;
    preview.style.setProperty('--card-height', `${drag.bounds.height}px`);
    for (const card of board.querySelectorAll('.card.selected')) {
      const copy = card.cloneNode(true) as HTMLButtonElement;
      copy.classList.remove('selected');
      preview.append(copy);
    }
    document.body.append(preview);
    drag.preview = preview;
    board.classList.add('dragging');
  }
  const lift = event.pointerType === 'touch' ? 12 : 0;
  drag.preview.style.transform = `translate(${drag.bounds.left + dx}px, ${drag.bounds.top + dy - lift}px)`;
  board.querySelector('.drop-target')?.classList.remove('drop-target');
  destination(event)?.classList.add('drop-target');
});

function endDrag(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointer) return;
  const { column, start, preview } = drag;
  drag = undefined;
  if (!preview) return;
  const target = event.type === 'pointerup' ? destination(event) : null;
  preview.remove();
  board.classList.remove('dragging');
  const previous = game.board.completed;
  if (target && game.move(column, start, Number(target.dataset.column))) {
    afterAction(previous, ready);
  } else {
    selected = undefined;
    render('No move made. Try another card or column.');
  }
}

board.addEventListener('pointerup', endDrag);
board.addEventListener('pointercancel', endDrag);
board.addEventListener('lostpointercapture', event => {
  if (event.target === board) endDrag(event);
});

board.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const card = event.target.closest<HTMLButtonElement>('.card');
  if (!card) return;
  const column = Number(card.closest<HTMLElement>('.column')!.dataset.column);
  const start = Number(card.dataset.index);
  const previous = game.board.completed;
  if (game.autoMove(column, start)) {
    afterAction(previous, ready);
  } else {
    render(isRun(game.board.columns[column], start) ?
      'No place for that run. Try another card.' : 'Choose a same-suit run or a top card.');
  }
});

undo.addEventListener('click', () => {
  if (!game.undo()) return;
  selected = undefined;
  saveGame();
  render(game.moves ? 'Undid the last move.' : 'Back to the starting layout.');
});

deal.addEventListener('click', () => {
  const previous = game.board.completed;
  if (game.deal()) afterAction(previous, 'Dealt one card to each column.');
  else render('Fill every empty column before dealing.');
});

document.querySelector('#hint')!.addEventListener('click', () => {
  if (game.board.completed === 8) return;
  const hint = game.hint();
  if (hint) {
    const card = game.board.columns[hint.from][hint.start];
    const name = `${rankNames[rankOf(card)]} of ${suits[suitOf(card)].name}`;
    const run = hint.start < game.board.columns[hint.from].length - 1 ? ' and its run' : '';
    render(`Try moving ${name}${run} from column ${hint.from + 1} to ${hint.to + 1}.`, hint);
  } else if (game.board.stock.length && game.board.columns.every(column => column.length)) {
    render('No improving move found. Try dealing a row.', 'deal');
  } else {
    render('No improving move found. Consider another move or undo.');
  }
});

document.querySelector('#help')!.addEventListener('click', () => rules.showModal());

function startGame(): void {
  game = new Game();
  selected = undefined;
  saveGame();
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
saveGame();
void enableUpdates(saveGame).catch(() => { /* Play remains available without a service worker. */ });
