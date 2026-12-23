/* Bu adres eski sürüme ait. Sayfa kendini yeniler ve yeni sürüm açılır. */
let t = 0; try { t = +sessionStorage.getItem('fizik.eski') || 0; } catch { }
if (Date.now() - t > 15000) { try { sessionStorage.setItem('fizik.eski', Date.now()); } catch { } location.reload(); await new Promise(() => { }); }
export const SAHNELER = {}, App = { open() { }, close() { } };
