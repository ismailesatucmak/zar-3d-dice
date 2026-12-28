import type { HistoryEntry } from '../storage/history';

export type HistoryList = { render(entries: HistoryEntry[]): void };

const timeFormat = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });

export function createHistoryList(root: HTMLElement, onReplay: (formula: string) => void): HistoryList {
  root.classList.add('history');
  const title = document.createElement('h2');
  title.className = 'history-title';
  title.textContent = 'Geçmiş';
  const list = document.createElement('ol');
  list.className = 'history-list';
  const empty = document.createElement('p');
  empty.className = 'history-empty';
  empty.textContent = 'Henüz atış yok.';
  root.append(title, list, empty);

  return {
    render(entries) {
      empty.hidden = entries.length > 0;
      list.replaceChildren(
        ...entries.map((e) => {
          const li = document.createElement('li');
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'history-item';
          btn.dataset.testid = 'history-item';
          btn.dataset.total = String(e.total);
          btn.setAttribute('aria-label', `${e.formula} tekrar at (son sonuç ${e.total})`);
          const f = document.createElement('span');
          f.className = 'history-formula';
          f.textContent = e.formula;
          const t = document.createElement('span');
          t.className = 'history-time';
          t.textContent = timeFormat.format(e.at);
          const total = document.createElement('span');
          total.className = 'history-total';
          total.textContent = String(e.total);
          btn.append(f, t, total);
          btn.addEventListener('click', () => onReplay(e.formula));
          li.append(btn);
          return li;
        }),
      );
    },
  };
}
