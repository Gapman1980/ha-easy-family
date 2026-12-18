/* Easy Family card - la giornata al nido in Home Assistant.
 * Caricata in automatico dall'integrazione easy_family: niente risorse da aggiungere, niente altre card da installare.
 *   type: custom:easy-family-card
 *   device_id: <dispositivo "Asilo ..."> (facoltativo: senza, prende il primo bambino)
 *   modo: mini | completa            (mini = tessera che apre la scheda completa; completa = tutto dentro la dashboard)
 *   demo: true                        (dati finti, per provarla senza account)
 * In piu' registra il pannello laterale "Asilo" (easy-family-panel).
 * https://github.com/Gapman1980/ha-easy-family  -  MIT
 */
const EF_VERSIONE = '1.0.0';

/* ------------------------------------------------------------------ entita' del bambino */
const EF_CHIAVI = {
  stato: 'stato', entrata: 'entrata', uscita: 'uscita', diario_oggi: 'diario_di_oggi', ultimo_evento: 'ultimo_evento',
  pranzo: 'pranzo', merende: 'merende', nanna: 'nanna', cambi: 'cambi', attivita: 'attivita', storico: 'storico_diario',
  presenze_mese: 'presenze_del_mese', messaggi_non_letti: 'messaggi_non_letti', ultimo_messaggio: 'ultimo_messaggio',
  foto: 'foto', video: 'video', menu_oggi: 'menu_di_oggi', prossimo_evento: 'prossimo_evento', fatture: 'fatture',
  documenti: 'documenti', richieste: 'richieste', aggiornato: 'ultimo_aggiornamento', all_asilo: 'all_asilo',
  novita: 'novita', aggiorna: 'aggiorna_da_easy',
};

function efBambini(hass) {
  const out = new Map();
  for (const e of Object.values((hass && hass.entities) || {})) {
    if (e.platform !== 'easy_family' || !e.device_id) continue;
    if (!out.has(e.device_id)) out.set(e.device_id, []);
    out.get(e.device_id).push(e.entity_id);
  }
  return out;
}

function efEntita(hass, deviceId) {
  const tutti = efBambini(hass);
  const id = deviceId && tutti.has(deviceId) ? deviceId : [...tutti.keys()][0];
  if (!id) return null;
  const ids = tutti.get(id), mappa = {};
  for (const eid of ids) {
    const tk = hass.entities[eid].translation_key;
    if (tk && EF_CHIAVI[tk] !== undefined) { mappa[tk] = eid; continue; }
    const suff = eid.split('.')[1];
    for (const [k, s] of Object.entries(EF_CHIAVI)) if (!mappa[k] && suff.endsWith('_' + s)) mappa[k] = eid;
  }
  const dev = (hass.devices || {})[id] || {};
  const nome = String(dev.name_by_user || dev.name || '').replace(/^Asilo\s+/i, '') || 'Bimbo';
  return { device: id, mappa, nome };
}

/* ------------------------------------------------------------------ dati finti (demo / immagini) */
function efDemo() {
  const oggi = new Date(), iso = n => { const d = new Date(oggi); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const img = (a, b, em) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><text x="60" y="78" font-size="52" text-anchor="middle">${em}</text></svg>`);
  const pranzo = [{ piatto: 'Pasta al pomodoro', voto: 4, quanto: 'Tutto' }, { piatto: 'Polpettine al forno', voto: 3, quanto: 'Quasi tutto' }, { piatto: 'Carote julienne', voto: 1, quanto: 'Poco' }, { piatto: 'Pane', voto: 4, quanto: 'Tutto' }];
  const voci = [
    { codice: 'd1', ora: '08:45', tipo: 'entry', nome: 'Entrata', titolo: 'Entrata', icona: 'mdi:login', educatrice: 'Maestra Giulia' },
    { codice: 'd2', ora: '09:15', tipo: 'snack', nome: 'Merenda', titolo: 'Merenda', icona: 'mdi:food-apple', cibi: [{ piatto: 'Mela e banana', voto: 4, quanto: 'Tutto' }], educatrice: 'Maestra Giulia' },
    { codice: 'd3', ora: '10:00', fine: '11:00', tipo: 'activity', nome: 'Attività', titolo: 'Pittura con le mani', icona: 'mdi:palette', dettaglio: "Oggi abbiamo dipinto con le mani un grande albero d'inverno: i bambini hanno scelto i colori, mescolato il bianco e il blu per fare la neve e lasciato le loro impronte sui rami. Il cartellone è appeso in entrata, venite a vederlo!", educatrice: 'Maestra Sara' },
    { codice: 'd4', ora: '11:15', tipo: 'lunch', nome: 'Pranzo', titolo: 'Pranzo', icona: 'mdi:silverware-fork-knife', cibi: pranzo, educatrice: 'Maestra Giulia' },
    { codice: 'd5', ora: '12:20', tipo: 'need', nome: 'Cambio', titolo: 'Cambio', icona: 'mdi:baby-face-outline', dettaglio: 'Pipì', educatrice: 'Maestra Sara' },
    { codice: 'd6', ora: '12:45', fine: '14:40', tipo: 'sleep', nome: 'Nanna', titolo: 'Nanna', icona: 'mdi:sleep', minuti: 115, educatrice: 'Maestra Sara' },
  ];
  const giorno = (n, e, u, pq, nm, att) => ({ data: iso(n), entrata: e, uscita: u, pranzo_quanto: pq, nanna_minuti: nm, cambi: 2, attivita: att ? [{ titolo: att }] : [] });
  const presenze = []; for (let n = -20; n <= 0; n++) { const d = new Date(oggi); d.setDate(d.getDate() + n); if (d.getMonth() === oggi.getMonth() && d.getDay() % 6 && n !== -6) presenze.push(iso(n)); }
  const foto = [['#ffd54f', '#ff8a65', '🎨'], ['#81d4fa', '#7986cb', '🧸'], ['#a5d6a7', '#4db6ac', '🌳'], ['#f48fb1', '#ce93d8', '🎵'], ['#fff59d', '#ffcc80', '🍎'], ['#90caf9', '#80deea', '🧩'], ['#ffab91', '#f06292', '🎈'], ['#b39ddb', '#9fa8da', '📚']]
    .map((c, i) => ({ data: iso(-Math.floor(i / 3)), ora: '10:' + (10 + i), anteprima: img(c[0], c[1], c[2]), foto: img(c[0], c[1], c[2]) }));
  const S = (state, attributes) => ({ state: String(state), attributes });
  return {
    nome: 'Leo',
    st: {
      stato: S('all_asilo', { entrata: '08:45', uscita: null, sezione: 'Sezione Coccinelle', educatrice: 'Maestra Giulia', nome: 'LEO ROSSI', foto_profilo: null }),
      diario_oggi: S(voci.length, { voci, riassunto: { pranzo, pranzo_quanto: 'Quasi tutto', merende: [{ ora: '09:15', quanto: 'Tutto', cibi: [{ piatto: 'Mela e banana', voto: 4, quanto: 'Tutto' }] }], nanna_minuti: 115, nanne: [{ dalle: '12:45', alle: '14:40', minuti: 115 }], cambi: 2, cacche: 1, pipi: 1, attivita: [{ titolo: 'Pittura con le mani' }] } }),
      ultimo_evento: S('12:45 Nanna', {}),
      cambi: S(2, { dettaglio: [{ ora: '10:40', titolo: 'Cambio', dettaglio: 'Cacca · normale' }, { ora: '12:20', titolo: 'Cambio', dettaglio: 'Pipì' }] }),
      storico: S(5, { giorni: [giorno(-1, '08:40', '16:10', 'Tutto', 110, 'Canzoni di Natale'), giorno(-2, '08:50', '16:00', 'Metà', 95, 'Travasi con la farina'), giorno(-3, '08:35', '15:45', 'Tutto', 120, 'Uscita in giardino'), giorno(-4, '09:00', '16:00', 'Quasi tutto', 100, 'Lettura animata')] }),
      presenze_mese: S(presenze.length, { giorni: presenze }),
      messaggi_non_letti: S(1, { messaggi: [
        { id: 901, titolo: 'Festa di Natale', testo: 'Care famiglie, venerdì alle 16:30 vi aspettiamo in salone per la festa di Natale con i bambini: canzoni, merenda insieme e una piccola sorpresa. Portate una tazza a testa!', da: 'Coordinatrice', data: iso(0) + ' 08:12', letto: false, urgente: false, allegati: [{ nome: 'invito.pdf' }] },
        { id: 900, titolo: 'Calze antiscivolo', testo: 'Ricordiamo di lasciare nell\'armadietto un paio di calze antiscivolo con il nome.', da: 'Maestra Giulia', data: iso(-2) + ' 16:02', letto: true, urgente: false, allegati: [] }] }),
      foto: S(foto.length, { foto }),
      video: S(1, { video: [{ data: iso(-1), ora: '11:20', anteprima: img('#4fc3f7', '#9575cd', '🎬'), video: '#' }] }),
      prossimo_evento: S('Festa di Natale', { eventi: [{ tipo: 'evento', titolo: 'Festa di Natale', inizio: iso(3), descrizione: 'In salone alle 16:30' }, { tipo: 'chiusura', titolo: 'Vacanze di Natale', inizio: iso(13), fine: iso(26) }] }),
      menu_oggi: S('Pasta al pomodoro', { mese: [{ data: iso(0), piatti: ['Pasta al pomodoro', 'Polpettine al forno', 'Carote'] }, { data: iso(1), piatti: ['Risotto alla zucca', 'Platessa', 'Piselli'] }, { data: iso(2), piatti: ['Minestrone', 'Frittata', 'Spinaci'] }] }),
      fatture: S(0, { righe: [] }), documenti: S(0, { documenti: [] }),
      aggiornato: S(new Date().toISOString(), { struttura: 'Nido Arcobaleno', dominio: 'demo' }),
    },
  };
}

/* ------------------------------------------------------------------ disegno */
const efEsc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const efCap = s => String(s || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
const efHm = m => !m ? '0m' : m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm';
const EF_QC = { 'Bis': '#00E5FF', 'Tutto': '#00E676', 'Quasi tutto': '#76FF03', 'Metà': '#FFD740', 'Poco': '#FFAB40', 'Niente': '#FF5252' };
const efQc = q => EF_QC[q] || '#90A4AE';
const EF_STATI = {
  all_asilo: ['#00E676', "All'asilo", 'mdi:school'], uscito: ['#40C4FF', 'Uscito', 'mdi:home-heart'], assente: ['#FFAB40', 'Assente', 'mdi:account-off'],
  non_entrato: ['#B388FF', 'Non ancora entrato', 'mdi:clock-outline'], weekend: ['#FF80AB', 'A casa', 'mdi:sofa'],
};
const EF_TC = { entry: '#00E676', exit: '#40C4FF', snack: '#FF9E40', lunch: '#FFD740', sleep: '#B388FF', need: '#80D8FF', activity: '#FF6FD8', absence: '#FF5252' };
const EF_LETTI = 'easy_family_letti';
const efLetti = () => { try { return new Set(JSON.parse(localStorage.getItem(EF_LETTI) || '[]')); } catch (e) { return new Set(); } };
const efSegna = id => { const s = efLetti(); if (s.has(id)) return; s.add(id); try { localStorage.setItem(EF_LETTI, JSON.stringify([...s].slice(-400))); } catch (e) { } };

function efDati(hass, cfg) {
  let st, nome, aggiorna = null;
  if (cfg.demo) { const d = efDemo(); st = d.st; nome = d.nome; }
  else {
    const b = efEntita(hass, cfg.device_id);
    if (!b) return null;
    st = {}; for (const [k, eid] of Object.entries(b.mappa)) if (hass.states[eid]) st[k] = hass.states[eid];
    nome = cfg.nome || b.nome; aggiorna = b.mappa.aggiorna || null;
  }
  const A = k => (st[k] && st[k].attributes) || {}, S = k => st[k] && st[k].state;
  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  const gg = d => { if (!d) return null; const x = new Date(String(d).slice(0, 10) + 'T00:00:00'); return Math.round((x - oggi) / 86400000); };
  const letti = efLetti();
  const MSG = A('messaggi_non_letti').messaggi || [];
  const nuovo = m => !m.letto && !letti.has('m' + m.id);
  const FOTO = A('foto').foto || [], VID = A('video').video || [];
  const giornoFoto = 'f' + oggi.toISOString().slice(0, 10);
  const fotoOggi = FOTO.concat(VID).filter(f => gg(f.data) === 0).length;
  const agg = A('aggiornato'), sito = agg.dominio && agg.dominio !== 'demo' ? `https://${agg.dominio}.easy.school/` : null;
  return {
    nome, stato: S('stato'), ST: A('stato'), RI: A('diario_oggi').riassunto || {}, VOCI: A('diario_oggi').voci || [], MSG, nuovo,
    NL: MSG.filter(nuovo).length, FOTO, VID, fotoNuove: letti.has(giornoFoto) ? 0 : fotoOggi, giornoFoto, gg, oggi,
    ultimo: S('ultimo_evento'), cambi: A('cambi').dettaglio || [], storico: A('storico').giorni || [], presenze: A('presenze_mese').giorni || [],
    eventi: A('prossimo_evento').eventi || [], menu: A('menu_oggi').mese || [], fatture: A('fatture'), documenti: A('documenti').documenti || [],
    struttura: agg.struttura || '', aggiornato: S('aggiornato'), sito, aggiorna,
  };
}

const EF_CSS_MINI = `
:host { display: block; height: 100%; }
ha-card { display: block; box-sizing: border-box; height: 100%; position: relative; overflow: hidden; isolation: isolate; cursor: pointer; padding: 8px 6px 9px; border-radius: var(--ha-card-border-radius, 14px); color: #fff; text-align: center;
  background: radial-gradient(85% 70% at 50% 30%, color-mix(in srgb, var(--c) 24%, transparent), transparent 70%), linear-gradient(160deg, #0f1a30, #070a12);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 50%, transparent), inset 0 0 14px color-mix(in srgb, var(--c) 22%, transparent); -webkit-tap-highlight-color: transparent; transition: transform .12s; }
ha-card:active { transform: scale(.97); }
.zi { position: relative; width: 44px; height: 40px; margin: 0 auto; display: grid; place-items: center; }
.zi ha-icon { --mdc-icon-size: 32px; color: var(--c); filter: drop-shadow(0 0 6px var(--c)); animation: ef_dondola 3s ease-in-out infinite; transform-origin: 50% 90%; }
.zi i { position: absolute; font-style: normal; color: #FFD740; text-shadow: 0 0 6px #FFD740; animation: ef_brilla 1.6s ease-in-out infinite; }
.zi .s1 { left: -2px; top: 2px; font-size: 10px; } .zi .s2 { right: 0; bottom: 2px; font-size: 8px; animation-delay: .8s; }
.zi .bd { position: absolute; right: -4px; top: -2px; min-width: 16px; height: 16px; padding: 0 3px; border-radius: 8px; font: 900 10px/16px system-ui; background: #FFAB00; color: #000; box-shadow: 0 0 8px #FFAB00; }
.nm { font-size: 9px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; color: #a9bccf; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mq { overflow: hidden; width: 100%; margin-top: 2px; font-size: 12.5px; font-weight: 700; text-align: left;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent); mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent); }
.mq span.n { display: inline-block; white-space: nowrap; will-change: transform; animation: ef_mq linear infinite; }
.mq i { color: #fff8; font-style: normal; }
.lamp { animation: ef_brilla 1s ease-in-out infinite; }
@keyframes ef_mq { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes ef_dondola { 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
@keyframes ef_brilla { 50% { opacity: .3; } }`;

function efMini(D) {
  const STC = EF_STATI[D.stato] || ['#90A4AE', '—', 'mdi:help'];
  const m = [];
  if (D.stato === 'all_asilo') m.push([STC[0], "All'asilo dalle " + (D.ST.entrata || ''), 0]);
  else if (D.stato === 'uscito') m.push([STC[0], 'Uscito alle ' + (D.ST.uscita || ''), 0]);
  else m.push([STC[0], STC[1], 0]);
  if (D.NL) m.push(['#FFD740', D.NL + (D.NL > 1 ? ' messaggi nuovi' : ' messaggio nuovo'), 1]);
  if (D.RI.pranzo_quanto) m.push([efQc(D.RI.pranzo_quanto), 'Pranzo: ' + D.RI.pranzo_quanto, 0]);
  if (D.RI.nanna_minuti) m.push(['#B388FF', 'Nanna ' + efHm(D.RI.nanna_minuti), 0]);
  if (D.ultimo && D.ultimo !== 'unknown') m.push(['#64FFDA', D.ultimo, 0]);
  if (D.fotoNuove) m.push(['#FF80AB', D.fotoNuove + ' foto nuove', 0]);
  const sep = '<i>&nbsp;•&nbsp;</i>';
  const seg = m.map(x => `<span class="${x[2] ? 'lamp' : ''}" style="color:${x[0]};text-shadow:0 0 8px ${x[0]}">${efEsc(x[1])}</span>`).join(sep);
  const lun = m.reduce((a, x) => a + x[1].length + 3, 0), SL = Math.max(5000, lun * 260);
  const col = D.NL ? '#FFD740' : STC[0];
  return { col, html: `<div class="zi"><ha-icon icon="mdi:teddy-bear"></ha-icon><i class="s1">✦</i><i class="s2">✦</i>${D.NL ? `<b class="bd">${D.NL}</b>` : ''}</div>
    <div class="nm">Asilo ${efEsc(D.nome)}</div>
    <div class="mq"><span class="n" style="animation-duration:${SL}ms;animation-delay:-${Date.now() % SL}ms">${seg}${sep}${seg}${sep}</span></div>` };
}

const EF_CSS_FULL = `
.w { color: #fff; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; max-width: 1180px; margin: 0 auto; padding: 4px 6px 10px; text-align: left; }
.w, .w * { box-sizing: border-box; overflow-wrap: anywhere; }
.w .k b, .w .mt, .w .bd2 em, .w .bh span, .w .gi span, .w .cb em { white-space: nowrap; overflow-wrap: normal; }
[data-url], [data-vai], [data-apri], [data-agg] { cursor: pointer; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
.premuto { transform: scale(.97); filter: brightness(1.3); transition: transform .12s; }
.bx.flash { animation: ef_lampo 1.6s ease-out; } @keyframes ef_lampo { 0%, 40% { box-shadow: inset 0 0 0 2px var(--b), 0 0 34px var(--b); } }
.hero { position: relative; display: flex; gap: 18px; align-items: center; padding: 18px; border-radius: 26px; overflow: hidden;
  background: radial-gradient(120% 140% at 0% 0%, #40c4ff33, transparent 60%), radial-gradient(120% 140% at 100% 100%, #69f0ae2e, transparent 60%), #0b1220;
  box-shadow: inset 0 0 0 1px #40c4ff55, 0 0 30px #40c4ff22; }
.hero::after { content: ''; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 30%, #ffffff12 50%, transparent 70%); background-size: 250% 100%; animation: ef_luce 6s linear infinite; pointer-events: none; }
.hero > div:last-child { min-width: 0; flex: 1; }
.av { position: relative; flex: none; width: 86px; height: 86px; border-radius: 50%; display: grid; place-items: center; font: 900 38px system-ui; isolation: isolate;
  background: linear-gradient(135deg, #40c4ff, #3d5afe); box-shadow: 0 0 24px #40c4ff88; }
.av img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.av::before { content: ''; position: absolute; inset: -6px; border-radius: 50%; background: conic-gradient(#40c4ff, #69f0ae, #ffd740, #ff80ab, #b388ff, #40c4ff);
  z-index: -1; animation: ef_gira 6s linear infinite; -webkit-mask: radial-gradient(circle, transparent 46px, #000 47px); mask: radial-gradient(circle, transparent 46px, #000 47px); }
.av ha-icon { position: absolute; right: -8px; bottom: -6px; --mdc-icon-size: 30px; color: #ffd740; filter: drop-shadow(0 0 6px #ffd740); animation: ef_salta 2.4s ease-in-out infinite; }
.hn { font-size: 26px; font-weight: 900; background: linear-gradient(90deg, #8be9ff, #b9f6ca, #ffd740); -webkit-background-clip: text; background-clip: text; color: transparent; }
.hs { font-size: 12.5px; color: #b3c3d6; margin-top: 2px; } .hs b { color: #fff; }
.hv { margin-top: 8px; display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12.5px; padding: 6px 11px; border-radius: 12px; background: #ffffff0d; box-shadow: inset 0 0 0 1px var(--g); }
.hv b { color: var(--g); text-shadow: 0 0 8px var(--g); } .hv ha-icon { --mdc-icon-size: 17px; color: var(--g); } .hv.vivo { animation: ef_pulsa 2.4s ease-in-out infinite; }
.kp { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin: 12px 0 4px; }
.k { text-align: center; padding: 10px 4px; border-radius: 16px; background: radial-gradient(90% 90% at 50% 0%, color-mix(in srgb, var(--k) 24%, transparent), transparent 70%), #0f1420;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--k) 45%, transparent); }
.k::after { content: '›'; display: block; font-size: 11px; color: var(--k); opacity: .7; margin-top: -2px; }
.k ha-icon { --mdc-icon-size: 22px; color: var(--k); filter: drop-shadow(0 0 6px var(--k)); }
.k b { display: block; font-size: 16px; margin-top: 2px; } .k span { font-size: 9.5px; color: #a3b0c4; text-transform: uppercase; letter-spacing: .6px; }
.gr { display: flex; align-items: flex-start; gap: 12px; margin-top: 12px; } .gc { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.stretto .gr { flex-direction: column; align-items: stretch; } .stretto .gc { flex: none; width: 100%; }
.bx { border-radius: 22px; padding: 14px; background: linear-gradient(180deg, color-mix(in srgb, var(--b) 10%, #0f131d), #0b0e16);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--b) 40%, transparent), 0 0 18px color-mix(in srgb, var(--b) 10%, transparent); min-width: 0; }
.bh { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; } .bh > ha-icon { --mdc-icon-size: 22px; color: var(--b); filter: drop-shadow(0 0 6px var(--b)); }
.bh b { font-size: 15.5px; flex: 1; } .bh span { font-size: 11px; padding: 2px 9px; border-radius: 10px; background: color-mix(in srgb, var(--b) 20%, transparent); color: var(--b); font-weight: 800; }
.mt { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; font-weight: 800; letter-spacing: .4px; text-transform: uppercase; padding: 3px 8px; border-radius: 9px;
  color: var(--m); background: color-mix(in srgb, var(--m) 16%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--m) 45%, transparent); } .mt ha-icon { --mdc-icon-size: 13px; }
.ls { display: grid; grid-template-columns: 46px 14px minmax(0, 1fr); gap: 6px; }
.lo { text-align: right; font: 800 13px system-ui; padding-top: 2px; } .lo small { display: block; font-size: 10px; color: #8b97ad; font-weight: 600; }
.ls > i { position: relative; } .ls > i::before { content: ''; position: absolute; left: 6px; top: 0; bottom: 0; width: 2px; background: linear-gradient(var(--m), transparent); opacity: .6; }
.ls > i::after { content: ''; position: absolute; left: 1px; top: 4px; width: 12px; height: 12px; border-radius: 50%; background: var(--m); box-shadow: 0 0 10px var(--m); }
.lt { padding-bottom: 12px; min-width: 0; } .lt > div { font-size: 13px; line-height: 1.4; margin: 5px 0 2px; } .lt > small { font-size: 10.5px; color: #8b97ad; }
.tx.lg { max-height: 74px; overflow: hidden; -webkit-mask-image: linear-gradient(#000 55%, transparent); mask-image: linear-gradient(#000 55%, transparent); }
.aperto .tx.lg, .tx.lg.aperto { max-height: none; -webkit-mask-image: none; mask-image: none; }
.altro { display: inline-block; font-size: 10.5px; font-weight: 800; color: #80D8FF; margin: 2px 0 4px; }
.cb { display: grid; grid-template-columns: minmax(0, 1fr) auto 74px; align-items: center; gap: 8px; padding: 4px 0; font-size: 12.5px; max-width: 520px; }
.cb em { font-style: normal; font-size: 10px; font-weight: 800; color: var(--q); min-width: 62px; text-align: right; }
.pa { display: inline-flex; gap: 3px; } .pa i { width: 9px; height: 9px; border-radius: 50%; background: #ffffff1a; } .pa i.on { background: var(--q); box-shadow: 0 0 6px var(--q); }
.pt2 { display: flex; align-items: center; gap: 8px; margin: 8px 0 2px; padding-top: 8px; border-top: 1px solid #ffffff10; } .pt2:first-child { border-top: none; margin-top: 0; padding-top: 0; }
.pt2 b { flex: 1; font-size: 13px; } .pt2 em { font-style: normal; font: 900 10px system-ui; letter-spacing: .6px; padding: 3px 8px; border-radius: 8px; color: #000; background: var(--q); box-shadow: 0 0 10px var(--q); }
.nn { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; } .nn span { color: #B388FF; font-weight: 900; }
.nb { position: relative; height: 14px; border-radius: 7px; background: #ffffff10; margin: 0 0 16px; }
.nb i { position: absolute; top: 0; bottom: 0; border-radius: 7px; background: linear-gradient(90deg, #7c4dff, #b388ff); box-shadow: 0 0 12px #b388ff; }
.nb s { position: absolute; top: 16px; left: 0; white-space: nowrap; transform: translateX(-50%); font-size: 9px; color: #8b97ad; text-decoration: none; }
.ps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 6px; }
.pt { text-align: center; padding: 9px 2px; border-radius: 14px; background: color-mix(in srgb, var(--p) 10%, #0b0e16); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--p) 40%, transparent); }
.pt ha-icon { --mdc-icon-size: 19px; color: var(--p); filter: drop-shadow(0 0 5px var(--p)); } .pt b { display: block; font-size: 19px; } .pt span { font-size: 9px; color: #a3b0c4; text-transform: uppercase; }
.cp { padding: 8px 2px 4px; border-top: 1px solid #ffffff10; } .cp:first-child { border-top: none; } .cp b { font-size: 13px; }
.cm { font-size: 10.5px; color: #8b97ad; margin-top: 3px; }
.sc { max-height: 480px; overflow-y: auto; padding-right: 4px; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.bd2 { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 9px 6px; border-radius: 12px; border-top: 1px solid #ffffff0d; }
.bd2 > ha-icon { flex: none; --mdc-icon-size: 20px; color: #FFD740; } .bd2 > div:not(.mtx) { flex: 1; min-width: 0; } .bd2 b { display: block; font-size: 13px; }
.bd2 small { font-size: 10.5px; color: #8b97ad; } .bd2.nu { background: #FFD74012; box-shadow: inset 0 0 0 1px #FFD74055; }
.bd2 em { flex: none; font: 900 9px system-ui; font-style: normal; letter-spacing: .8px; padding: 3px 7px; border-radius: 8px; background: #FFD740; color: #000; animation: ef_pulsa 1.6s ease-in-out infinite; }
.bd2 em.ad { background: #FF4081; color: #fff; } .bd2.lt > ha-icon { color: #69F0AE; }
.mtx { flex-basis: 100%; font-size: 12.5px; line-height: 1.45; color: #dbe4f0; max-height: 52px; overflow: hidden; -webkit-mask-image: linear-gradient(#000 40%, transparent); mask-image: linear-gradient(#000 40%, transparent); padding-left: 30px; }
.bd2.aperto .mtx { max-height: none; -webkit-mask-image: none; mask-image: none; } .bd2 .altro { padding-left: 30px; }
.gal { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; }
.ph { position: relative; aspect-ratio: 1; border-radius: 12px; overflow: hidden; background: #ffffff0d; box-shadow: inset 0 0 0 1px #ffffff22; }
.ph img { width: 100%; height: 100%; object-fit: cover; display: block; } .ph ha-icon { position: absolute; inset: 0; margin: auto; width: 40px; height: 40px; --mdc-icon-size: 40px; color: #fff; filter: drop-shadow(0 0 8px #000); }
.ph small { position: absolute; left: 0; right: 0; bottom: 0; padding: 10px 5px 3px; font-size: 9.5px; font-weight: 700; background: linear-gradient(transparent, #000c); }
.gs { display: flex; gap: 10px; padding: 8px 0; border-top: 1px solid #ffffff10; } .gs:first-child { border-top: none; }
.gd { flex: none; width: 76px; font: 800 12px system-ui; color: #80D8FF; text-transform: capitalize; padding-top: 3px; }
.gi { display: flex; flex-wrap: wrap; gap: 5px; } .gi span { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 3px 8px; border-radius: 9px; background: #ffffff0d; color: var(--q, #dbe4f0); }
.gi ha-icon { --mdc-icon-size: 13px; } .gi .ac { color: #FF9AE6; }
.cal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; } .cal b { font-size: 9.5px; color: #8b97ad; }
.cal span { aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%; font-size: 11px; font-weight: 700; color: #8b97ad; background: #ffffff08; }
.cal span.we { opacity: .4; } .cal span.si { background: #00E676; color: #000; box-shadow: 0 0 8px #00E67688; } .cal span.no { background: #ffffff05; color: #5d6880; text-decoration: line-through; }
.cal span.og { box-shadow: inset 0 0 0 2px #40C4FF; color: #fff; }
.vu { text-align: center; padding: 16px 6px; font-size: 13px; color: #a3b0c4; } .vu ha-icon { display: block; margin: 0 auto 6px; --mdc-icon-size: 30px; color: #00E676; filter: drop-shadow(0 0 8px #00E676); }
.ft { margin-top: 12px; text-align: center; font-size: 10.5px; color: #6b7891; }
.bt { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; margin: 6px 4px 0; border-radius: 12px; background: #40c4ff22; box-shadow: inset 0 0 0 1px #40c4ff77; color: #80D8FF; font-weight: 800; font-size: 12px; text-decoration: none; }
.bt ha-icon { --mdc-icon-size: 16px; }
.primo .k, .primo .ls, .primo .bd2, .primo .ph, .primo .gs { animation: ef_entra .45s ease-out both; animation-delay: var(--d, 0s); }
@keyframes ef_entra { from { opacity: 0; transform: translateY(8px); } }
@keyframes ef_gira { to { transform: rotate(360deg); } } @keyframes ef_luce { from { background-position: 150% 0; } to { background-position: -100% 0; } }
@keyframes ef_salta { 50% { transform: translateY(-5px) rotate(-8deg); } } @keyframes ef_pulsa { 50% { transform: scale(1.04); filter: brightness(1.25); } }
.piccolo .kp { grid-template-columns: repeat(3, minmax(0, 1fr)); } .piccolo .hn { font-size: 22px; } .piccolo .av { width: 68px; height: 68px; font-size: 30px; }
.piccolo .av::before { -webkit-mask: radial-gradient(circle, transparent 37px, #000 38px); mask: radial-gradient(circle, transparent 37px, #000 38px); }`;

function efCompleta(D, aperti) {
  const STC = EF_STATI[D.stato] || ['#90A4AE', '—', 'mdi:help'];
  const { RI, VOCI, ST, gg, oggi } = D;
  const dl = d => new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  const quando = n => n === null ? '' : n < -1 ? Math.abs(n) + ' giorni fa' : n === -1 ? 'ieri' : n === 0 ? 'oggi' : n === 1 ? 'domani' : 'tra ' + n + ' giorni';
  let k = 0; const d = () => `style="--d:${(k++ * 0.04).toFixed(2)}s"`;
  const vuoto = (ic, t) => `<div class="vu"><ha-icon icon="${ic}"></ha-icon>${t}</div>`;
  const box = (ic, col, tit, extra, corpo, sez) => `<section class="bx" data-sez="${sez || ''}" style="--b:${col}"><div class="bh"><ha-icon icon="${ic}"></ha-icon><b>${tit}</b>${extra || ''}</div>${corpo}</section>`;
  const pal = v => `<span class="pa">${[1, 2, 3, 4].map(i => `<i class="${v !== null && v !== undefined && i <= v ? 'on' : ''}"></i>`).join('')}</span>`;
  const cibi = l => (l || []).map(c => `<div class="cb" style="--q:${efQc(c.quanto)}"><span>${efEsc(c.piatto)}</span>${pal(c.voto)}<em>${efEsc(c.quanto || '')}</em></div>`).join('');

  const tl = VOCI.length ? VOCI.map(v => {
    const c = EF_TC[v.tipo] || '#90A4AE', ap = aperti.has('v' + v.codice), lungo = (v.dettaglio || '').length > 140;
    return `<div class="ls" style="--m:${c}" ${d()}><div class="lo">${efEsc(v.ora || '')}<small>${efEsc(v.fine || '')}</small></div><i></i>
      <div class="lt"><span class="mt" style="--m:${c}"><ha-icon icon="${efEsc(v.icona)}"></ha-icon>${efEsc(v.titolo || v.nome)}</span>
      ${v.cibi ? `<div>${cibi(v.cibi)}</div>` : v.minuti ? `<div>Ha dormito <b>${efHm(v.minuti)}</b></div>` : v.dettaglio ? `<div class="tx ${lungo ? 'lg' : ''} ${ap ? 'aperto' : ''}" ${lungo ? `data-apri="v${efEsc(v.codice)}"` : ''}>${efEsc(v.dettaglio).replace(/\n/g, '<br>')}</div>${lungo ? `<span class="altro" data-apri="v${efEsc(v.codice)}">${ap ? 'chiudi ▲' : 'leggi tutto ▼'}</span>` : ''}` : ''}
      ${v.educatrice ? `<small>${efEsc(v.educatrice)}</small>` : ''}</div></div>`;
  }).join('') : vuoto(D.stato === 'weekend' ? 'mdi:sofa' : 'mdi:clock-outline', D.stato === 'weekend' ? 'Oggi niente asilo: si sta a casa!' : 'Il diario di oggi è ancora vuoto');

  const pranzo = RI.pranzo || [], mer = RI.merende || [];
  const pasti = (pranzo.length ? `<div class="pt2"><b>Pranzo</b>${RI.pranzo_quanto ? `<em style="--q:${efQc(RI.pranzo_quanto)}">${efEsc(RI.pranzo_quanto)}</em>` : ''}</div>${cibi(pranzo)}` : vuoto('mdi:silverware-fork-knife', 'Pranzo non ancora registrato'))
    + mer.map(m => `<div class="pt2"><b>Merenda ${efEsc(m.ora || '')}</b>${m.quanto ? `<em style="--q:${efQc(m.quanto)}">${efEsc(m.quanto)}</em>` : ''}</div>${cibi(m.cibi)}`).join('');

  const nanne = RI.nanne || [];
  const nanna = nanne.length ? nanne.map(n => {
    const a = n.dalle ? n.dalle.split(':') : null, b = n.alle ? n.alle.split(':') : null;
    const x0 = a ? ((+a[0] * 60 + +a[1]) - 420) / 720 * 100 : 0, x1 = b ? ((+b[0] * 60 + +b[1]) - 420) / 720 * 100 : x0 + 2;
    return `<div class="nn"><b>${efEsc(n.dalle)} → ${efEsc(n.alle || '...')}</b><span>${efHm(n.minuti)}</span></div><div class="nb"><i style="left:${Math.max(0, x0)}%;width:${Math.max(2, x1 - x0)}%"></i><s>7</s><s style="left:50%">13</s><s style="left:100%;transform:translateX(-100%)">19</s></div>`;
  }).join('') : vuoto('mdi:sleep-off', 'Nessuna nanna registrata');

  const cambi = `<div class="ps">${[['mdi:baby-face-outline', 'Cambi', RI.cambi || 0, '#80D8FF'], ['mdi:emoticon-poop', 'Cacche', RI.cacche || 0, '#BCAAA4'], ['mdi:water', 'Pipì', RI.pipi || 0, '#FFF176']]
    .map(p => `<div class="pt" style="--p:${p[3]}"><ha-icon icon="${p[0]}"></ha-icon><b>${p[2]}</b><span>${p[1]}</span></div>`).join('')}</div>
    ${D.cambi.map(c => `<div class="cm">${efEsc(c.ora)} · ${efEsc(c.titolo)}${c.dettaglio ? ' · ' + efEsc(c.dettaglio) : ''}</div>`).join('')}`;

  const msg = D.MSG.length ? `<div class="sc">${D.MSG.map(m => {
    const ap = aperti.has('m' + m.id), lt = !D.nuovo(m);
    return `<div class="bd2 ${lt ? 'lt' : 'nu'} ${ap ? 'aperto' : ''}" data-apri="m${efEsc(m.id)}" ${d()}><ha-icon icon="${m.urgente ? 'mdi:alert-decagram' : lt ? 'mdi:email-open' : 'mdi:email-alert'}"></ha-icon>
      <div><b>${efEsc(efCap(m.titolo))}</b><small>${efEsc(m.da)} · ${m.data ? dl(m.data) + ' ' + String(m.data).slice(11, 16) : ''}${(m.allegati || []).length ? ' · 📎 ' + m.allegati.length : ''}</small></div>
      ${lt ? '' : '<em>NUOVO</em>'}${m.urgente ? '<em class="ad">URGENTE</em>' : ''}
      <div class="mtx">${efEsc(m.testo).replace(/\n/g, '<br>')}</div><span class="altro">${ap ? 'chiudi ▲' : 'leggi ▼'}</span></div>`;
  }).join('')}</div>` : vuoto('mdi:email-check', 'Nessun messaggio');

  const media = D.VID.map(v => Object.assign({ v: 1 }, v)).concat(D.FOTO).sort((a, b) => String(b.data + b.ora).localeCompare(String(a.data + a.ora)));
  const foto = media.length ? `<div class="gal">${media.slice(0, 24).map(f => `<div class="ph" data-ph="${efEsc(f.v ? f.video : f.foto)}" data-v="${f.v ? 1 : ''}" data-dt="${efEsc(dl(f.data) + (f.ora ? ' · ' + f.ora : ''))}" ${d()}><img loading="lazy" src="${efEsc(f.anteprima)}">${f.v ? '<ha-icon icon="mdi:play-circle"></ha-icon>' : ''}<small>${dl(f.data)}</small></div>`).join('')}</div>`
    : vuoto('mdi:image-off', 'Nessuna foto in questo periodo');

  const giorni = D.storico.filter(g => gg(g.data) < 0).slice(0, 8);
  const stor = giorni.length ? giorni.map(g => `<div class="gs" ${d()}><div class="gd">${dl(g.data)}</div><div class="gi">
      <span><ha-icon icon="mdi:clock-outline"></ha-icon>${efEsc(g.entrata || '?')}–${efEsc(g.uscita || '?')}</span>
      ${g.pranzo_quanto ? `<span style="--q:${efQc(g.pranzo_quanto)}"><ha-icon icon="mdi:silverware-fork-knife"></ha-icon>${efEsc(g.pranzo_quanto)}</span>` : ''}
      ${g.nanna_minuti ? `<span><ha-icon icon="mdi:sleep"></ha-icon>${efHm(g.nanna_minuti)}</span>` : ''}
      ${g.cambi ? `<span><ha-icon icon="mdi:baby-face-outline"></ha-icon>${g.cambi}</span>` : ''}
      ${(g.attivita || []).map(a => `<span class="ac"><ha-icon icon="mdi:palette"></ha-icon>${efEsc(efCap(a.titolo))}</span>`).join('')}</div></div>`).join('')
    : vuoto('mdi:calendar-blank', 'Nessun giorno precedente');

  const pres = new Set(D.presenze);
  const m0 = new Date(oggi.getFullYear(), oggi.getMonth(), 1), nG = new Date(oggi.getFullYear(), oggi.getMonth() + 1, 0).getDate(), off = (m0.getDay() + 6) % 7;
  const iso = n => `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
  const cal = `<div class="cal">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${'<i></i>'.repeat(off)}${Array.from({ length: nG }, (_, i) => i + 1).map(n => {
    const s = iso(n), we = ((off + n - 1) % 7) >= 5, c = pres.has(s) ? 'si' : gg(s) < 0 && !we ? 'no' : gg(s) === 0 ? 'og' : '';
    return `<span class="${c} ${we ? 'we' : ''}">${n}</span>`;
  }).join('')}</div><div class="cm" style="text-align:center">${pres.size} giorni al nido questo mese</div>`;

  const ev = D.eventi.length ? D.eventi.map(e => `<div class="cp"><span class="mt" style="--m:${e.tipo === 'chiusura' ? '#FF5252' : '#FF80AB'}">${efEsc(e.tipo)}</span> <b>${efEsc(e.titolo)}</b><div class="cm">${e.inizio ? dl(e.inizio) : ''}${e.fine && String(e.fine).slice(0, 10) !== String(e.inizio).slice(0, 10) ? ' → ' + dl(e.fine) : ''} · ${quando(gg(e.inizio))}${e.descrizione ? ' · ' + efEsc(e.descrizione) : ''}</div></div>`).join('') : '';
  const menu = D.menu.filter(x => gg(x.data) >= 0).slice(0, 5).map(x => `<div class="cp"><b>${dl(x.data)}</b><div class="cm">${efEsc((x.piatti || []).join(' · ') || x.titolo || x.descrizione)}</div></div>`).join('');
  const FA = D.fatture || {};
  const fat = (FA.righe || []).map(r => `<div class="cp"><b>${efEsc(r.number || r.title || 'Fattura')}</b><div class="cm">${efEsc(Object.entries(r).filter(([kk, v]) => v && typeof v !== 'object' && !/^id/.test(kk)).map(([, v]) => v).join(' · '))}</div></div>`).join('')
    + D.documenti.map(r => `<div class="cp"><b>${efEsc(r.title || r.name || 'Documento')}</b><div class="cm">${efEsc(r.date || '')}</div></div>`).join('');

  const kp = [['mdi:' + (D.stato === 'uscito' ? 'home-heart' : 'school'), D.stato === 'uscito' ? ST.uscita : ST.entrata || '—', D.stato === 'uscito' ? 'uscito' : 'entrato', STC[0], 'giornata'],
    ['mdi:silverware-fork-knife', RI.pranzo_quanto || '—', 'pranzo', efQc(RI.pranzo_quanto), 'pasti'],
    ['mdi:sleep', RI.nanna_minuti ? efHm(RI.nanna_minuti) : '—', 'nanna', '#B388FF', 'nanna'],
    ['mdi:email', D.NL, 'da leggere', D.NL ? '#FFD740' : '#00E676', 'messaggi'],
    ['mdi:image-multiple', D.FOTO.length + D.VID.length, 'foto/video', '#FF80AB', 'foto']];
  const att = (RI.attivita || [])[0];
  const agg = D.aggiornato && !isNaN(new Date(D.aggiornato)) ? new Date(D.aggiornato).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '—';
  const iniz = efEsc(String(D.nome || '?').slice(0, 1).toUpperCase());
  return `<div class="hero"><div class="av">${ST.foto_profilo ? `<img src="${efEsc(ST.foto_profilo)}">` : iniz}<ha-icon icon="mdi:teddy-bear"></ha-icon></div>
      <div><div class="hn">${efEsc(D.nome)} al nido</div><div class="hs">${ST.sezione ? `<b>${efEsc(efCap(ST.sezione))}</b>` : ''}${ST.educatrice ? ' · con <b>' + efEsc(ST.educatrice) + '</b>' : ''}${D.struttura ? ' · ' + efEsc(efCap(D.struttura)) : ''}</div>
      <div class="hv ${D.stato === 'all_asilo' ? 'vivo' : ''}" style="--g:${STC[0]}"><ha-icon icon="${STC[2]}"></ha-icon><b>${STC[1]}</b>${ST.entrata ? ' · entrato alle ' + efEsc(ST.entrata) : ''}${ST.uscita ? ' · uscito alle ' + efEsc(ST.uscita) : ''}</div>
      ${att ? `<div class="hs" style="margin-top:6px">🎨 Oggi: <b>${efEsc(efCap(att.titolo))}</b></div>` : ''}</div></div>
    <div class="kp">${kp.map((x, i) => `<div class="k" data-vai="${x[4]}" style="--k:${x[3]};--d:${(i * 0.06).toFixed(2)}s"><ha-icon icon="${x[0]}"></ha-icon><b>${efEsc(x[1])}</b><span>${x[2]}</span></div>`).join('')}</div>
    <div class="gr">
      <div class="gc">${box('mdi:timeline-clock', '#40C4FF', 'La giornata di oggi', `<span>${VOCI.length} momenti</span>`, tl, 'giornata')}${box('mdi:calendar-text', '#80D8FF', 'Gli ultimi giorni', '', stor)}</div>
      <div class="gc">${box('mdi:silverware-fork-knife', '#FFD740', 'Pranzo e merende', '', pasti, 'pasti')}${box('mdi:sleep', '#B388FF', 'Nanna', RI.nanna_minuti ? `<span>${efHm(RI.nanna_minuti)}</span>` : '', nanna, 'nanna')}${box('mdi:baby-face-outline', '#80D8FF', 'Cambi', '', cambi)}${box('mdi:email-newsletter', '#FFD740', "Messaggi dall'asilo", `<span>${D.NL} da leggere</span>`, msg, 'messaggi')}</div>
      <div class="gc">${box('mdi:image-multiple', '#FF80AB', 'Foto e video', `<span>${D.FOTO.length} foto · ${D.VID.length} video</span>`, foto, 'foto')}${box('mdi:calendar-check', '#00E676', 'Presenze del mese', '', cal)}${ev ? box('mdi:calendar-star', '#FF80AB', 'Eventi e chiusure', `<span>${D.eventi.length}</span>`, ev) : ''}${menu ? box('mdi:food', '#FFAB40', 'Menu', '', menu) : ''}${fat ? box('mdi:receipt-text', '#FF8A80', 'Fatture e documenti', '', fat) : ''}</div>
    </div>
    <div class="ft">Aggiornato da Easy alle ${agg} · in automatico ogni 30 secondi all'orario del nido<br>
      ${D.aggiorna ? '<span class="bt" data-agg="1"><ha-icon icon="mdi:cloud-refresh"></ha-icon>Aggiorna adesso</span>' : ''}${D.sito ? `<span class="bt" data-url="${efEsc(D.sito)}"><ha-icon icon="mdi:open-in-new"></ha-icon>Apri Easy</span>` : ''}</div>`;
}

/* ------------------------------------------------------------------ visore foto/video dentro la card (niente nuove pagine: in kiosk non si tornerebbe indietro) */
function efVisore(radice, lista, i) {
  if (!lista.length) return;
  const vecchio = radice.querySelector('.efv'); if (vecchio) vecchio.remove();
  const v = document.createElement('div'); v.className = 'efv';
  v.innerHTML = `<style>
.efv { position: fixed; inset: 0; z-index: 99999; background: #000e; display: flex; align-items: center; justify-content: center; touch-action: none; animation: efv_in .2s ease-out; }
@keyframes efv_in { from { opacity: 0 } to { opacity: 1 } }
.efv .cn { max-width: 100vw; max-height: 100vh; display: flex; align-items: center; justify-content: center; }
.efv img, .efv video { max-width: 100vw; max-height: calc(100vh - 110px); object-fit: contain; border-radius: 10px; }
.efv .b { position: absolute; width: 48px; height: 48px; border-radius: 50%; background: #ffffff26; color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; -webkit-tap-highlight-color: transparent; box-shadow: 0 0 0 1px #ffffff40; }
.efv .b ha-icon { --mdc-icon-size: 30px; }
.efv .x { top: max(14px, env(safe-area-inset-top)); right: 14px; background: #FF4081cc; }
.efv .pr { left: 10px; top: 50%; margin-top: -24px; } .efv .nx { right: 10px; top: 50%; margin-top: -24px; }
.efv .dt { position: absolute; bottom: max(16px, env(safe-area-inset-bottom)); left: 0; right: 0; text-align: center; color: #fff; font: 700 14px sans-serif; text-shadow: 0 1px 3px #000; }
</style><div class="cn"></div><div class="b pr"><ha-icon icon="mdi:chevron-left"></ha-icon></div><div class="b nx"><ha-icon icon="mdi:chevron-right"></ha-icon></div><div class="b x"><ha-icon icon="mdi:close"></ha-icon></div><div class="dt"></div>`;
  const cn = v.querySelector('.cn'), dt = v.querySelector('.dt');
  const mostra = () => {
    const f = lista[i];
    cn.innerHTML = f.v ? `<video src="${efEsc(f.src)}" controls autoplay playsinline></video>` : `<img src="${efEsc(f.src)}">`;
    dt.textContent = (f.dt || '') + '  ·  ' + (i + 1) + '/' + lista.length;
    v.querySelector('.pr').style.display = lista.length > 1 ? '' : 'none';
    v.querySelector('.nx').style.display = lista.length > 1 ? '' : 'none';
  };
  const vai = n => { i = (i + n + lista.length) % lista.length; mostra(); };
  const chiudi = () => { v.remove(); document.removeEventListener('keydown', tasti); };
  const tasti = e => { if (e.key === 'Escape') chiudi(); else if (e.key === 'ArrowLeft') vai(-1); else if (e.key === 'ArrowRight') vai(1); };
  document.addEventListener('keydown', tasti);
  let x0 = null, y0 = 0;
  v.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
  v.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { vai(dx < 0 ? 1 : -1); return; }
    if (dy > 90) { chiudi(); return; }
  });
  v.addEventListener('click', e => {
    e.stopPropagation();
    const p = e.composedPath();
    if (p.some(x => x.classList && x.classList.contains('x'))) return chiudi();
    if (p.some(x => x.classList && x.classList.contains('pr'))) return vai(-1);
    if (p.some(x => x.classList && x.classList.contains('nx'))) return vai(1);
    if (e.target === v || e.target === cn) chiudi();
  });
  mostra(); radice.appendChild(v);
}

/* ------------------------------------------------------------------ scheda completa (usata da card, finestra e pannello) */
class EfVista {
  constructor(radice, host) { this.r = radice; this.host = host; this.aperti = new Set(); this.primo = true; this.firma = ''; this._clic(); }
  _clic() {
    this.r.addEventListener('click', e => {
      const el = e.composedPath().find(x => x && x.dataset && (x.dataset.ph || x.dataset.url || x.dataset.vai || x.dataset.apri || x.dataset.agg));
      if (!el) return;
      el.classList.add('premuto'); setTimeout(() => el.classList.remove('premuto'), 300);
      if (el.dataset.ph) { const tutte = [...this.r.querySelectorAll('.ph[data-ph]')]; efVisore(this.r, tutte.map(x => ({ src: x.dataset.ph, v: !!x.dataset.v, dt: x.dataset.dt })), tutte.indexOf(el)); return; }
      if (el.dataset.url) { if (el.dataset.url !== '#') window.open(el.dataset.url, '_blank', 'noopener'); return; }
      if (el.dataset.agg) { const h = this.host.hass, id = this.D && this.D.aggiorna; if (h && id) h.callService('button', 'press', { entity_id: id }); return; }
      if (el.dataset.apri) {
        const kk = el.dataset.apri;
        if (kk[0] === 'm') efSegna(kk);
        this.aperti.has(kk) ? this.aperti.delete(kk) : this.aperti.add(kk);
        this.disegna(true); return;
      }
      const sez = this.r.querySelector(`[data-sez="${el.dataset.vai}"]`);
      if (sez) { sez.scrollIntoView({ behavior: 'smooth', block: 'start' }); sez.classList.add('flash'); setTimeout(() => sez.classList.remove('flash'), 1600); }
    });
  }
  _misura(box) {
    if (!box) return;
    if (!this._ro) { this._ro = new ResizeObserver(() => this._misura(box)); this._ro.observe(box); }
    const larg = box.clientWidth;
    if (!larg) return;
    box.classList.toggle('stretto', larg < 900); box.classList.toggle('piccolo', larg < 520);
  }
  aggiorna(D, forza) {
    this.D = D;
    const firma = JSON.stringify([D.stato, D.aggiornato, D.VOCI.length, D.NL, D.FOTO.length, D.MSG.length, D.ultimo, Math.floor(Date.now() / 60000)]);
    if (!forza && firma === this.firma) return;
    this.firma = firma; this.disegna();
  }
  disegna() {
    if (!this.D) return;
    if (this.D.fotoNuove) efSegna(this.D.giornoFoto);
    const box = this.r.querySelector('.w'), sc = [...this.r.querySelectorAll('.sc')].map(x => x.scrollTop);
    box.classList.toggle('primo', this.primo);
    box.innerHTML = efCompleta(this.D, this.aperti);
    this._misura(box);
    this.r.querySelectorAll('.sc').forEach((x, i) => { x.scrollTop = sc[i] || 0; });
    this.primo = false;
  }
}

/* ------------------------------------------------------------------ finestra a tutto schermo (dalla tessera mini) */
class EfFinestra {
  static apri(card) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;';
    const r = el.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>${EF_CSS_FULL}
      .fondo { position: absolute; inset: 0; background: #090c14; overflow-y: auto; -webkit-overflow-scrolling: touch; animation: ef_su .25s ease-out; }
      @keyframes ef_su { from { opacity: 0; transform: translateY(24px); } }
      .barra { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 10px; padding: calc(8px + env(safe-area-inset-top)) 12px 8px; background: #090c14ee; backdrop-filter: blur(8px); color: #fff; font: 800 17px system-ui; }
      .x { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; background: #ffffff12; } .x ha-icon { --mdc-icon-size: 24px; }
      </style><div class="fondo"><div class="barra"><span class="x"><ha-icon icon="mdi:close"></ha-icon></span><span>Asilo di ${efEsc(card._D ? card._D.nome : '')}</span></div><div class="w"></div></div>`;
    document.body.appendChild(el);
    const vista = new EfVista(r, card);
    const chiudi = () => { el.remove(); card._finestra = null; window.removeEventListener('keydown', esc); window.removeEventListener('popstate', chiudi); };
    const esc = e => { if (e.key === 'Escape') chiudi(); };
    r.querySelector('.x').addEventListener('click', () => { if (history.state && history.state.efFinestra) history.back(); else chiudi(); });
    window.addEventListener('keydown', esc);
    history.pushState({ efFinestra: 1 }, ''); window.addEventListener('popstate', chiudi);
    card._finestra = vista;
    if (card._D) vista.aggiorna(card._D, true);
  }
}

/* ------------------------------------------------------------------ la card */
class EasyFamilyCard extends HTMLElement {
  setConfig(config) { this._cfg = Object.assign({ modo: 'mini' }, config || {}); this._fatto = false; if (this._hass) this._aggiorna(); }
  set hass(h) { this._hass = h; this._aggiorna(); }
  get hass() { return this._hass; }
  connectedCallback() { this._timer = setInterval(() => this._aggiorna(true), 60000); }
  disconnectedCallback() { clearInterval(this._timer); }
  getCardSize() { return this._cfg && this._cfg.modo === 'completa' ? 12 : 2; }
  getGridOptions() { return this._cfg && this._cfg.modo === 'completa' ? { columns: 'full' } : { columns: 3, rows: 2, min_columns: 3 }; }
  _base() {
    const r = this.shadowRoot || this.attachShadow({ mode: 'open' });
    if (this._cfg.modo === 'completa') {
      r.innerHTML = `<style>${EF_CSS_FULL} ha-card { display: block; background: #090c14; padding: 8px; border-radius: var(--ha-card-border-radius, 16px); overflow: hidden; }</style><ha-card><div class="w"></div></ha-card>`;
      this._vista = new EfVista(r, this);
    } else {
      r.innerHTML = `<style>${EF_CSS_MINI}</style><ha-card></ha-card>`;
      r.querySelector('ha-card').addEventListener('click', () => EfFinestra.apri(this));
      this._vista = null;
    }
    this._fatto = true;
  }
  _aggiorna(tempo) {
    if (!this._cfg || (!this._hass && !this._cfg.demo)) return;
    if (!this._fatto) this._base();
    const D = efDati(this._hass, this._cfg);
    const r = this.shadowRoot;
    if (!D) { r.innerHTML = `<ha-card style="padding:16px">Easy Family: nessun bambino trovato. Configura l'integrazione <b>Easy Family</b>.</ha-card>`; this._fatto = false; return; }
    this._D = D;
    if (this._vista) this._vista.aggiorna(D, false);
    else {
      const m = efMini(D), hc = r.querySelector('ha-card'), firma = m.html.replace(/animation-delay:-\d+ms/, '');
      hc.style.setProperty('--c', m.col);
      if (hc.__f !== firma) { hc.innerHTML = m.html; hc.__f = firma; }
    }
    if (this._finestra) this._finestra.aggiorna(D, false);
  }
  static getStubConfig(hass) {
    const b = hass ? efEntita(hass) : null;
    return b ? { device_id: b.device, modo: 'mini' } : { demo: true, modo: 'mini' };
  }
  static getConfigElement() { return document.createElement('easy-family-card-editor'); }
}

class EasyFamilyCardEditor extends HTMLElement {
  setConfig(c) { this._cfg = c; this._disegna(); }
  set hass(h) { this._hass = h; this._disegna(); }
  _disegna() {
    if (!this._hass || !this._cfg) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._form.computeLabel = s => ({ device_id: 'Bambino', modo: 'Come mostrarla', nome: 'Nome da mostrare (facoltativo)', demo: 'Dati di prova' }[s.name]);
      this._form.addEventListener('value-changed', e => this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: e.detail.value }, bubbles: true, composed: true })));
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.data = this._cfg;
    this._form.schema = [
      { name: 'device_id', selector: { device: { integration: 'easy_family' } } },
      { name: 'modo', selector: { select: { mode: 'dropdown', options: [{ value: 'mini', label: 'Tessera piccola (tocco = scheda completa)' }, { value: 'completa', label: 'Scheda completa nella dashboard' }] } } },
      { name: 'nome', selector: { text: {} } },
      { name: 'demo', selector: { boolean: {} } },
    ];
  }
}

/* ------------------------------------------------------------------ pannello laterale "Asilo" */
class EasyFamilyPanel extends HTMLElement {
  set hass(h) { this._hass = h; this._aggiorna(); }
  set narrow(n) { this._narrow = n; }
  set panel(p) { this._panel = p; }
  connectedCallback() { this._timer = setInterval(() => this._aggiorna(), 60000); }
  disconnectedCallback() { clearInterval(this._timer); }
  _aggiorna() {
    if (!this._hass) return;
    const r = this.shadowRoot || this.attachShadow({ mode: 'open' });
    const figli = [...efBambini(this._hass).keys()];
    if (!r.querySelector('.w')) {
      r.innerHTML = `<style>${EF_CSS_FULL}
        :host { display: block; min-height: 100vh; background: #090c14; }
        .top { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #090c14ee; backdrop-filter: blur(8px); color: #fff; font: 800 18px system-ui; }
        .top ha-menu-button { color: #fff; } .ch { display: flex; gap: 6px; margin-left: auto; } .ch span { padding: 5px 12px; border-radius: 12px; background: #ffffff10; font-size: 13px; cursor: pointer; }
        .ch span.on { background: #40c4ff44; box-shadow: inset 0 0 0 1px #40c4ff; }
        .w { padding-top: 10px; }</style>
        <div class="top"><ha-menu-button></ha-menu-button><span>Asilo</span><div class="ch"></div></div><div class="w"></div>`;
      this._vista = new EfVista(r, this);
      r.querySelector('.ch').addEventListener('click', e => { const s = e.composedPath().find(x => x.dataset && x.dataset.dev); if (s) { this._dev = s.dataset.dev; this._vista.primo = true; this._vista.firma = ''; this._aggiorna(); } });
    }
    const mb = r.querySelector('ha-menu-button'); if (mb) { mb.hass = this._hass; mb.narrow = this._narrow; }
    if (!figli.length) { r.querySelector('.w').innerHTML = '<div class="vu">Nessun bambino: configura l\'integrazione Easy Family.</div>'; return; }
    if (!this._dev || !figli.includes(this._dev)) this._dev = figli[0];
    const ch = r.querySelector('.ch');
    const chip = figli.length > 1 ? figli.map(f => `<span data-dev="${f}" class="${f === this._dev ? 'on' : ''}">${efEsc(efEntita(this._hass, f).nome)}</span>`).join('') : '';
    if (ch.__h !== chip) { ch.innerHTML = chip; ch.__h = chip; }
    const D = efDati(this._hass, { device_id: this._dev });
    if (D) this._vista.aggiorna(D, false);
  }
}

if (!customElements.get('easy-family-card')) {
  customElements.define('easy-family-card', EasyFamilyCard);
  customElements.define('easy-family-card-editor', EasyFamilyCardEditor);
  customElements.define('easy-family-panel', EasyFamilyPanel);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'easy-family-card', name: 'Easy Family - Asilo', description: 'La giornata al nido: entrata, pranzo, nanna, messaggi, foto e video.', preview: true, documentationURL: 'https://github.com/Gapman1980/ha-easy-family' });
  console.info(`%c EASY FAMILY %c ${EF_VERSIONE} `, 'background:#40c4ff;color:#000;font-weight:700', 'background:#0b1220;color:#80D8FF');
}
