export const DECK_STYLES = [
  { id: 'crimson', label: 'Crimson' },
  { id: 'navy', label: 'Navy' },
  { id: 'emerald', label: 'Emerald' },
];

export const DEFAULT_DECK_STYLE = 'crimson';

export function nextDeckStyle(current) {
  const idx = DECK_STYLES.findIndex((s) => s.id === current);
  return DECK_STYLES[(idx + 1) % DECK_STYLES.length].id;
}

export function getDeckStyleMeta(id) {
  return DECK_STYLES.find((s) => s.id === id) || DECK_STYLES[0];
}

function deckRoundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

export function drawDeckBack(g, w, h, {
  style = DEFAULT_DECK_STYLE,
  isDeckTop = false,
  deckCount = 0,
  debugLabel = null,
  highlight = null,
} = {}) {
  const r = Math.min(12, w * 0.11);
  deckRoundRect(g, -w / 2, -h / 2, w, h, r);

  const grad = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  let borderCol = '#fde68a';
  let innerCol = 'rgba(253, 230, 138, 0.55)';
  let ornamentCol = '#fde68a';
  let symbol = '★';

  if (style === 'navy') {
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(1, '#0f172a');
    borderCol = '#bae6fd';
    innerCol = 'rgba(186, 230, 253, 0.55)';
    ornamentCol = '#e0f2fe';
    symbol = '❖';
  } else if (style === 'emerald') {
    grad.addColorStop(0, '#166534');
    grad.addColorStop(1, '#052e16');
    borderCol = '#fde68a';
    innerCol = 'rgba(253, 230, 138, 0.52)';
    ornamentCol = '#fef08a';
    symbol = '◆';
  } else {
    grad.addColorStop(0, '#991b1b');
    grad.addColorStop(1, '#641313');
    borderCol = '#fde68a';
    innerCol = 'rgba(253, 230, 138, 0.55)';
    ornamentCol = '#fde68a';
    symbol = '★';
  }

  g.fillStyle = grad;
  g.fill();

  if (highlight === 'shown') {
    g.lineWidth = 3.5;
    g.strokeStyle = '#38bdf8';
  } else {
    g.lineWidth = 3;
    g.strokeStyle = borderCol;
  }
  g.stroke();

  // Inner ornamental border / pattern per deck style
  deckRoundRect(g, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, Math.max(4, r - 4));
  g.lineWidth = 1.5;
  g.strokeStyle = innerCol;
  g.stroke();

  if (w >= 70 && !isDeckTop && !debugLabel) {
    g.save();
    g.strokeStyle = innerCol;
    g.lineWidth = 1;
    if (style === 'navy') {
      // Subtle diamond cross inside frame
      g.beginPath();
      g.moveTo(0, -h / 2 + 16);
      g.lineTo(w / 2 - 16, 0);
      g.lineTo(0, h / 2 - 16);
      g.lineTo(-w / 2 + 16, 0);
      g.closePath();
      g.stroke();
    } else if (style === 'emerald') {
      // Second inset frame with soft corner arcs
      deckRoundRect(g, -w / 2 + 14, -h / 2 + 14, w - 28, h - 28, Math.max(3, r - 6));
      g.stroke();
    }
    g.restore();
  }

  if (isDeckTop) {
    g.fillStyle = 'rgba(254, 243, 199, 0.88)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 16px system-ui, -apple-system, sans-serif';
    g.fillText('DECK', 0, -24);
    g.font = '800 40px system-ui, -apple-system, sans-serif';
    g.fillStyle = '#fef3c7';
    g.fillText(String(deckCount), 0, 14);
  } else if (debugLabel) {
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 32px system-ui, -apple-system, sans-serif';
    g.fillText(String(debugLabel.rank), 0, -10);
    g.font = '700 13px system-ui, -apple-system, sans-serif';
    const label = debugLabel.suit ? debugLabel.suit[0].toUpperCase() + debugLabel.suit.slice(1) : '';
    g.fillText(label, 0, 22);
  } else {
    g.fillStyle = ornamentCol;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${w >= 70 ? 30 : 18}px system-ui, -apple-system, sans-serif`;
    g.fillText(symbol, 0, 1);
  }
}
