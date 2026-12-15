const FAMILIES = { Animals: ['cat', 'dog', 'tiger'],
                   'Round things': ['apple', 'circle', 'basketball', 'soccer ball'],
                   Buildings: ['house', 'barn', 'church'] };
const MODELS = ['CNN', 'LSTM', 'Transformer'];
const COLORS = ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#56B4E9', '#CC79A7'];
// Loads flipbook.json; add ?data=sample-flipbook.json to the URL to test with the fake data.
const DATA_URL = new URLSearchParams(location.search).get('data') || 'flipbook.json';
 
const $ = id => document.getElementById(id);
let data, d = 0, k = 1;      // drawing index, strokes shown
let mode = 'guess';          // 'guess' | 'results' | 'end'
let yourStroke = null;       // stroke where you first guessed right
 
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
 
let anim = null;              // running stroke animation
 
function paint(upTo, lastFrac) {
  const drawing = data.drawings[d];
  const ctx = $('canvas').getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, 256, 256);
  ctx.setTransform(0.85, 0, 0, 0.85, 19, 19);   // padding so strokes don't touch the edge
  ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawing.strokes.slice(0, upTo).forEach(([xs, ys], i) => {
    const last = i === upTo - 1;
    const m = last ? Math.max(1, Math.ceil(xs.length * lastFrac)) : xs.length;
    ctx.strokeStyle = COLORS[Math.min(i, COLORS.length - 1)];
    ctx.beginPath();
    for (let j = 0; j < m; j++) j ? ctx.lineTo(xs[j], ys[j]) : ctx.moveTo(xs[j], ys[j]);
    if (m === 1) ctx.lineTo(xs[0] + 0.1, ys[0]);   // single point: show a dot
    ctx.stroke();
  });
}
 
// Draws strokes 1..k; the newest stroke is drawn in like a pen (about 0.5 s).
function draw() {
  const drawing = data.drawings[d];
  $('counter').textContent = `Stroke ${k}/${drawing.strokes.length}`;
  if (anim) cancelAnimationFrame(anim);
  const t0 = performance.now(), DUR = 500;
  const step = now => {
    const f = Math.min(1, (now - t0) / DUR);
    paint(k, f);
    anim = f < 1 ? requestAnimationFrame(step) : null;
  };
  anim = requestAnimationFrame(step);
}
 
function clearSelected() {
  document.querySelectorAll('.row button.selected').forEach(b => b.classList.remove('selected'));
}
 
function closePanel() {
  $('panel').classList.remove('open');
  mode = 'guess';
  clearSelected();
}
 
function guess(btn) {
  if (mode === 'end') return;
  const name = btn.dataset.cat;
  const drawing = data.drawings[d];
  const g = drawing.guesses[k - 1];
  clearSelected();
  btn.classList.add('selected');
  if (name === drawing.label) yourStroke = k;
 
  const line = (who, what) =>
    `<div class="line ${what === drawing.label ? 'right' : 'wrong'}"><span>${who}</span><span>${what}</span></div>`;
  $('results').innerHTML =
    line('Your guess', name) + MODELS.map(m => line(m, g[m].guess)).join('');
  $('next').textContent = (yourStroke || k >= drawing.strokes.length) ? 'See scoreboard' : 'Next stroke';
  $('panel').classList.add('open');
  mode = 'results';
}
 
// First stroke after which the guesses stayed right to the end (null if wrong at the end).
function stayedRightFrom(rights) {
  let first = null;
  for (let i = rights.length - 1; i >= 0 && rights[i]; i--) first = i + 1;
  return first;
}
 
function showEnd() {
  const drawing = data.drawings[d];
  const n = drawing.strokes.length;
  const firstRight = m => { const i = drawing.guesses.findIndex(g => g[m].guess === drawing.label); return i < 0 ? null : i + 1; };
  const rows = [['You', yourStroke]].concat(MODELS.map(m => [m, firstRight(m)]));
  const scores = rows.map(r => r[1]).filter(s => s !== null);
  const best = scores.length ? Math.min(...scores) : null;
 
  $('results').innerHTML =
    `<h3>It was a ${drawing.label}!</h3><p class="sub">First right guess</p>` +
    rows.map(([who, s]) =>
      `<div class="score ${s !== null && s === best ? 'best' : ''}"><span>${who}</span>` +
      `<span>${s === null ? 'never' : `stroke ${s}`}</span></div>`).join('');
  $('next').textContent = 'Next drawing';
  $('panel').classList.add('open');
  mode = 'end';
}
 
function goTo(step) {
  closePanel();
  d = (d + step + data.drawings.length) % data.drawings.length;   // wrap around
  k = 1;
  yourStroke = null;
  const c = $('canvas');                 // slide the new drawing in from the right
  c.classList.remove('slide-in'); void c.offsetWidth; c.classList.add('slide-in');
  draw();
}
 
function next() {
  const n = data.drawings[d].strokes.length;
  if (mode === 'end') return goTo(1);
  if (yourStroke || k >= n) return showEnd();
  closePanel();
  k++;
  draw();
}
 
function buildButtons() {
  const box = $('choices');
  for (const [family, cats] of Object.entries(FAMILIES)) {
    box.insertAdjacentHTML('beforeend', `<h4>${family}</h4>`);
    const row = document.createElement('div');
    row.className = 'row';
    cats.forEach(c => {
      const b = document.createElement('button');
      b.textContent = c;
      b.dataset.cat = c;
      b.onclick = () => guess(b);
      row.appendChild(b);
    });
    box.appendChild(row);
  }
}
 
$('next').onclick = next;
 
fetch(DATA_URL)
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(j => {
    data = j;
    shuffle(data.drawings);
    $('loading').remove();
    buildButtons();
    draw();
  })
  .catch(e => { $('loading').textContent = `Couldn't load ${DATA_URL} (${e.message})`; });
 