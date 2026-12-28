import { SUPPORTED_SIDES, type Sides } from '../notation/ast';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Die silhouettes in a 24×24 box. */
const SHAPES: Record<Sides, string> = {
  4: '12,2.5 22,20.5 2,20.5',
  6: '4,4 20,4 20,20 4,20',
  8: '12,1.5 21.5,12 12,22.5 2.5,12',
  10: '12,1.5 21.5,10 12,22.5 2.5,10',
  12: '12,1.5 22,8.8 18.2,20.5 5.8,20.5 2,8.8',
  20: '12,1.5 21.5,6.8 21.5,17.2 12,22.5 2.5,17.2 2.5,6.8',
  100: '12,1.5 21.5,10 12,22.5 2.5,10',
};

function icon(sides: Sides): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('points', SHAPES[sides]);
  svg.append(poly);
  return svg;
}

export function createDiceButtons(root: HTMLElement, onDie: (sides: Sides) => void): void {
  root.classList.add('dice-buttons');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Zar ekle');
  for (const sides of SUPPORTED_SIDES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'die-btn';
    btn.dataset.testid = `die-${sides}`;
    btn.setAttribute('aria-label', `1d${sides} ekle`);
    const label = document.createElement('span');
    label.textContent = sides === 100 ? 'd%' : `d${sides}`;
    btn.append(icon(sides), label);
    btn.addEventListener('click', () => onDie(sides));
    root.append(btn);
  }
}
