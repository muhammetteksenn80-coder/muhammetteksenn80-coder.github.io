/* Ana sayfa, ünite sayfaları ve gezinme. Üç boyutlu motor ancak bir sahne açılınca yüklenir. */
import { $, ICON, store } from './ortak.js';
import { UNITELER } from './veri.js';

const SAHNE = {}; let M = null;
for (const u of UNITELER) u.sahneler.forEach((s, i) => { SAHNE[s.id] = s; s.unite = u; s.next = u.sahneler[i + 1]; });

/* ----- İlerleme ----- */
const biten = s => (s.m ? s.m.map(m => s.id + '.' + m) : [s.id]).reduce((t, k) => t + store.get(k, []).length, 0);
function durum(n, a, g) { n.innerHTML = ICON.star + (a >= g ? 'Bütün görevler tamam' : a ? `${a} / ${g} görev tamam` : `${g} görev`); n.classList.toggle('var', a > 0); n.classList.toggle('bitti', a >= g); }
function ilerleme() {
  for (const n of document.querySelectorAll('.durum[data-id]')) { const s = SAHNE[n.dataset.id]; durum(n, biten(s), s.g); }
  for (const n of document.querySelectorAll('.durum[data-u]')) { const L = UNITELER.find(u => u.id === n.dataset.u).sahneler, a = L.reduce((t, s) => t + biten(s), 0), g = L.reduce((t, s) => t + s.g, 0); durum(n, a, g); }
}

/* ----- Ünite sayfası ----- */
function unite(u) {
  document.title = `${u.sinif}. sınıf ${u.ad} | Fizik simülasyonları`;
  $('#unite').innerHTML = `<header class="ust-bant"><a class="geri" href="#sinif-${u.sinif}" aria-label="Bütün üniteler">${ICON.back}</a><div><p>${u.sinif}. sınıf, ${u.no}. ünite</p><h1>${u.ad}</h1></div></header>
<div class="rota"><svg class="iz" aria-hidden="true"><path/></svg><ol>${u.sahneler.map((s, i) => `<li><a href="#${s.id}"><img src="gorsel/${s.id}.jpg" alt="${s.alt}" width="960" height="660"${i > 2 ? ' loading="lazy"' : ''}><b class="no" aria-hidden="true">${i + 1}</b><h2>${s.ad}</h2><p>${s.d}</p><span class="durum" data-id="${s.id}"></span></a></li>`).join('')}</ol></div>`;
  goster('unite'); ilerleme(); yerles(); new ResizeObserver(yerles).observe($('.rota'));
}
/* Kartlar yılan gibi dizilir: tek satırlar soldan sağa, çift satırlar sağdan sola */
function yerles() {
  const L = [...document.querySelectorAll('#unite .rota li')]; if (!L.length) return; const n = innerWidth < 640 ? 1 : innerWidth < 900 ? 2 : 3;
  L.forEach((li, i) => { const r = Math.floor(i / n), c = r % 2 ? n - 1 - i % n : i % n; li.style.gridArea = `${r + 1}/${c + 1}`; li.classList.toggle('asagi', n > 1 && c === 1); }); yolCiz(n === 1);
}
/* Sahneleri sırasıyla bağlayan noktalı yol: yazıların üstünden değil, kenar boşluğundan geçer */
function yolCiz(one) {
  const box = $('#unite .rota'), P = box?.querySelector('.iz path'); if (!box?.offsetParent) return; const b = box.getBoundingClientRect();
  const R = [...box.querySelectorAll('li img')].map(i => { const r = i.getBoundingClientRect(); return { l: r.left - b.left, r: r.right - b.left, y: r.top - b.top + r.height / 2, x: r.left - b.left + r.width / 2, t: r.top - b.top }; }); let d = `M${R[0].x} ${R[0].y}`;
  for (let i = 1; i < R.length; i++) {
    const q = R[i - 1], p = R[i], dx = p.x - q.x, dy = p.y - q.y; if (Math.abs(dx) > Math.abs(dy)) { d += `C${q.x + dx * 0.45} ${q.y + 34} ${p.x - dx * 0.45} ${p.y - 34} ${p.x} ${p.y}`; continue; }
    const s = one ? (i % 2 ? 1 : -1) : q.x > b.width / 2 ? 1 : -1, e = s > 0 ? q.r : q.l, room = s > 0 ? innerWidth - b.left - q.r : b.left + q.l, k = e + s * Math.min(one ? 22 : 46, room - 12); d += `L${e} ${q.y}C${k + s * 4} ${q.y + 6} ${k} ${q.y + 40} ${k} ${q.y + 80}L${k} ${p.t - 30}C${k} ${p.y - 10} ${one ? k : e} ${p.y} ${p.x} ${p.y}`;
  }
  P.setAttribute('d', d);
}

/* ----- Yeni sürüm: sayfa açıkken site güncellenirse, simülasyonu bölmeden bir sonraki geçişte kendini yeniler ----- */
const SURUM = 'c82b93e1'; let yeni = '', bakti = 0;
function tazele() { if (!yeni) return false; try { sessionStorage.setItem('fizik.surum', yeni); } catch { return false; } location.reload(); return true; }
async function surumBak() {
  if (!SURUM || yeni || Date.now() - bakti < 20000) return; bakti = Date.now();
  try { const r = await fetch('surum.txt?' + bakti, { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : ''; if (!/^[0-9a-f]{8}$/.test(v) || v === SURUM || sessionStorage.getItem('fizik.surum') === v) return; yeni = v; if ($('#oyun').hidden || performance.now() < 6000) tazele(); } catch { }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) surumBak(); });

/* ----- Görünümler ----- */
function goster(ad) { if (ad !== 'oyun') { M?.App.close(); document.body.classList.remove('oyunda'); } for (const k of ['ev', 'unite', 'oyun']) $('#' + k).hidden = k !== ad; }
let evY = 0, sira = 0;
async function sahne(def) {
  const no = ++sira; $('#yok').hidden = true; $('#eylem').hidden = $('#panel').hidden = false; M?.App.close(); goster('oyun'); document.body.classList.add('oyunda'); scrollTo(0, 0);
  $('#baslik').textContent = def.ad; document.title = def.ad + ' | Fizik simülasyonları'; $('#geri').href = '#' + def.unite.id; $('#c').style.opacity = 0; $('#sahne').style.backgroundImage = `url(gorsel/${def.id}.jpg)`; $('#panel').innerHTML = ''; $('#ek').innerHTML = '';
  try { const [m, u] = await Promise.all([import('./motor.js'), import(`./u-${def.unite.id}.js`)]); M = m; if (no !== sira) return; if (!def.Sim) Object.assign(def, u.SAHNELER[def.id]); m.App.open(def); }
  catch (e) { console.error(e); if (no !== sira) return; const y = $('#yok'); y.textContent = navigator.onLine === false ? 'İnternet bağlantısı yok. Bağlanınca sayfayı yenile.' : 'Sahne açılamadı. Sayfayı yenile; yine olmazsa tarayıcını güncelle ya da Chrome, Edge, Safari veya Firefox’un yeni bir sürümüyle dene.'; y.hidden = false; $('#eylem').hidden = $('#panel').hidden = true; }
}
function git() {
  if (tazele()) return; surumBak();
  let id = location.hash.slice(1); if (id === 'harita') id = '11-1'; if (!$('#ev').hidden) evY = scrollY;
  if (SAHNE[id]) return sahne(SAHNE[id]); sira++; const u = UNITELER.find(u => u.id === id); if (u) { unite(u); scrollTo(0, 0); return; }
  goster('ev'); document.title = 'Fizik simülasyonları'; ilerleme(); const h = /^sinif-\d+$/.test(id) && document.getElementById(id); if (h) h.scrollIntoView(); else scrollTo(0, id ? 0 : evY);
}
addEventListener('hashchange', git);
git();
