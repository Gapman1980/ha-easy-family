"""Coordinatore Easy Family: legge tutte le sezioni e prepara i dati per sensori e card."""
from __future__ import annotations

import html
import logging
import re
import time
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import EasyAuthError, EasyClient, EasyError
from .const import (
    DOMAIN,
    EVENTO_NOVITA,
    GIORNI_STORICO,
    ICONE_DIARIO,
    INTERVALLO_ASILO_SEC,
    INTERVALLO_PESANTI_MIN,
    INTERVALLO_RIPOSO_SEC,
    ORA_FINE_ASILO,
    ORA_INIZIO_ASILO,
    PORZIONI,
    TIPI_DIARIO,
)

_LOGGER = logging.getLogger(__name__)

_TAG = re.compile(r"<[^>]+>")
_SPAZI = re.compile(r"[ \t​\xa0]+")


def testo_pulito(valore: Any, massimo: int = 4000) -> str:
    """Toglie HTML e immagini incorporate dal testo dei messaggi."""
    if valore is None:
        return ""
    t = str(valore)
    t = re.sub(r"<img[^>]*>", " ", t, flags=re.I)
    t = re.sub(r"<br\s*/?>|</p>|</div>|</li>", "\n", t, flags=re.I)
    t = html.unescape(_TAG.sub(" ", t))
    t = _SPAZI.sub(" ", t)
    t = re.sub(r"\n\s*\n+", "\n", t).strip()
    return t[:massimo]


def _ora(v: Any) -> str | None:
    if not v:
        return None
    s = str(v)
    return s[:5] if len(s) >= 5 else s


def _minuti(inizio: str | None, fine: str | None) -> int | None:
    try:
        h1, m1 = map(int, str(inizio)[:5].split(":"))
        h2, m2 = map(int, str(fine)[:5].split(":"))
    except (ValueError, TypeError):
        return None
    d = (h2 * 60 + m2) - (h1 * 60 + m1)
    return d if d >= 0 else None


def _cibi(v: Any) -> list[dict[str, Any]]:
    if not v:
        return []
    if isinstance(v, str):
        try:
            import json

            v = json.loads(v)
        except ValueError:
            return [{"piatto": v, "voto": None, "quanto": None}]
    out = []
    if isinstance(v, dict):
        for nome, voto in v.items():
            try:
                n = int(voto)
            except (TypeError, ValueError):
                n = None
            out.append({"piatto": str(nome).strip().capitalize(), "voto": n, "quanto": PORZIONI.get(n) if n is not None else None})
    elif isinstance(v, list):
        for x in v:
            out.append({"piatto": str(x), "voto": None, "quanto": None})
    return out


_GIORNI_SETT = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def _nome_piatto(x: Any) -> str:
    if isinstance(x, dict):
        return testo_pulito(x.get("name") or x.get("title") or x.get("food") or "", 200)
    return testo_pulito(x, 200)


def _menu_settimana(r: dict) -> list[dict[str, Any]]:
    """Menu settimanale {mon: [...], tue: [...]} -> una voce per giorno (data = lunedì + n)."""
    sett = None
    for k in ("dishes", "foods", "menu", "courses", "rows"):
        v = r.get(k)
        if isinstance(v, dict) and any(g in v for g in _GIORNI_SETT):
            sett = v
            break
    if sett is None and any(isinstance(r.get(g), list) for g in _GIORNI_SETT):
        sett = r
    if sett is None:
        return []
    inizio = str(r.get("date") or r.get("start") or r.get("day") or r.get("date_start") or "")[:10]
    try:
        lun = date.fromisoformat(inizio)
        lun -= timedelta(days=lun.weekday())
    except ValueError:
        lun = None
    titolo = testo_pulito(r.get("title") or r.get("name"), 200)
    out = []
    for i, g in enumerate(_GIORNI_SETT):
        piatti = [n for n in (_nome_piatto(x) for x in (sett.get(g) or [])) if n]
        if not piatti:
            continue
        out.append(
            {
                "data": (lun + timedelta(days=i)).isoformat() if lun else inizio,
                "titolo": titolo,
                "piatti": piatti,
                "descrizione": None,
            }
        )
    return out


def _media_porzioni(cibi: list[dict]) -> str | None:
    voti = [c["voto"] for c in cibi if c.get("voto") is not None]
    if not voti:
        return None
    return PORZIONI.get(round(sum(voti) / len(voti)))


class EasyCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """Un coordinatore per account Easy (tutti i figli)."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, client: EasyClient) -> None:
        super().__init__(
            hass,
            _LOGGER,
            name=f"{DOMAIN}_{entry.entry_id}",
            update_interval=timedelta(seconds=INTERVALLO_ASILO_SEC),
        )
        self.entry = entry
        self.client = client
        self._pesanti: dict[str, dict[str, Any]] = {}
        self._ultimo_pesanti = 0.0
        self._forza_pesanti = True
        self._store: Store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}.visti")
        self._visti: dict[str, list[str]] | None = None

    # -------------------------------------------------------------- intervallo
    def _scegli_intervallo(self) -> None:
        ora = dt_util.now()
        feriale = ora.weekday() < 5
        if feriale and ORA_INIZIO_ASILO <= ora.hour < ORA_FINE_ASILO:
            secondi = INTERVALLO_ASILO_SEC
        else:
            secondi = INTERVALLO_RIPOSO_SEC
        self.update_interval = timedelta(seconds=secondi)

    def forza_tutto(self) -> None:
        self._forza_pesanti = True

    # ------------------------------------------------------------------ update
    async def _async_update_data(self) -> dict[str, Any]:
        self._scegli_intervallo()
        if self._visti is None:
            self._visti = await self._store.async_load() or {}
        try:
            await self.client.assicura_login()
        except EasyAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except EasyError as err:
            raise UpdateFailed(str(err)) from err

        oggi = dt_util.now().date()
        pesanti = self._forza_pesanti or (time.time() - self._ultimo_pesanti) > INTERVALLO_PESANTI_MIN * 60
        figli: dict[str, Any] = {}
        errori: list[str] = []
        for f in self.client.figli:
            fid = f.get("id_student")
            if fid is None:
                continue
            try:
                figli[str(fid)] = await self._leggi_figlio(f, oggi, pesanti, errori)
            except EasyAuthError as err:
                raise ConfigEntryAuthFailed(str(err)) from err
            except EasyError as err:
                errori.append(f"{fid}: {err}")
                if self.data and str(fid) in self.data.get("figli", {}):
                    figli[str(fid)] = self.data["figli"][str(fid)]
        if not figli and errori:
            raise UpdateFailed("; ".join(errori)[:500])
        if pesanti:
            self._ultimo_pesanti = time.time()
            self._forza_pesanti = False
        await self._novita(figli)
        return {
            "figli": figli,
            "aggiornato": dt_util.now().isoformat(),
            "struttura": self.client.school.get("name") or self.client.dominio,
            "dominio": self.client.dominio,
            "errori": errori[-10:],
        }

    async def _sezione(self, errori: list[str], nome: str, coro, vuoto: Any) -> Any:
        try:
            return await coro
        except EasyAuthError:
            raise
        except EasyError as err:
            errori.append(f"{nome}: {err}")
            _LOGGER.debug("Easy: sezione %s non letta: %s", nome, err)
            return vuoto

    async def _leggi_figlio(self, f: dict, oggi: date, pesanti: bool, errori: list[str]) -> dict[str, Any]:
        c = self.client
        fid = int(f["id_student"])
        d_oggi = oggi.isoformat()
        d_inizio = (oggi - timedelta(days=GIORNI_STORICO - 1)).isoformat()
        inizio_mese = oggi.replace(day=1)
        fine_mese = (inizio_mese + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        mese_prec = (inizio_mese - timedelta(days=1)).replace(day=1)
        fra_60 = oggi + timedelta(days=60)

        diario = await self._sezione(errori, "diario", c.diario(fid, d_inizio, d_oggi), [])
        note = await self._sezione(errori, "note", c.note_diario(fid, d_inizio, d_oggi), [])
        presenze = await self._sezione(errori, "presenze", c.presenze(fid, inizio_mese.isoformat(), fine_mese.isoformat()), [])
        bacheca = await self._sezione(errori, "bacheca", c.bacheca(fid, d_oggi), {})
        non_letti = await self._sezione(errori, "non_letti", c.non_letti(fid), {})

        chiave = str(fid)
        vecchi = self._pesanti.get(chiave, {})
        if pesanti or not vecchi:
            p: dict[str, Any] = {}
            p["foto"] = await self._sezione(errori, "foto", c.media(fid, mese_prec.isoformat(), fine_mese.isoformat(), "photo"), vecchi.get("foto", []))
            p["video"] = await self._sezione(errori, "video", c.media(fid, mese_prec.isoformat(), fine_mese.isoformat(), "video"), vecchi.get("video", []))
            p["menu"] = await self._sezione(errori, "menu", c.menu(fid, inizio_mese.isoformat(), fine_mese.isoformat()), vecchi.get("menu", []))
            p["eventi"] = await self._sezione(errori, "eventi", c.eventi(fid, mese_prec.isoformat(), fra_60.isoformat()), vecchi.get("eventi", {}))
            p["fatture"] = await self._sezione(errori, "fatture", c.fatture(fid, oggi.year), vecchi.get("fatture", {}))
            p["documenti"] = await self._sezione(errori, "documenti", c.documenti(fid), vecchi.get("documenti", {}))
            p["richieste"] = await self._sezione(errori, "richieste", c.richieste(fid), vecchi.get("richieste", {}))
            self._pesanti[chiave] = p
        p = self._pesanti[chiave]
        # i messaggi a ogni giro: sono la novita' piu' importante
        p["messaggi"] = await self._sezione(errori, "messaggi", c.messaggi(fid), vecchi.get("messaggi", {}))
        return self._elabora(f, oggi, diario, note, presenze, bacheca, non_letti, p)

    # ---------------------------------------------------------------- elabora
    def _voce_diario(self, r: dict) -> dict[str, Any]:
        tipo = str(r.get("type") or "")
        v: dict[str, Any] = {
            "codice": r.get("code") or f"{r.get('date')}-{r.get('start')}-{tipo}",
            "data": r.get("date"),
            "ora": _ora(r.get("start")),
            "fine": _ora(r.get("end")),
            "tipo": tipo,
            "nome": TIPI_DIARIO.get(tipo, tipo.capitalize()),
            "icona": ICONE_DIARIO.get(tipo, "mdi:circle-medium"),
            "educatrice": (r.get("personal") or "").title() or None,
        }
        titolo = v["nome"]
        dettaglio = ""
        if tipo in ("lunch", "snack"):
            cibi = _cibi(r.get("foods"))
            v["cibi"] = cibi
            v["quanto"] = _media_porzioni(cibi)
            dettaglio = ", ".join(f"{x['piatto']} ({x['quanto'] or '-'})" if x.get("quanto") else x["piatto"] for x in cibi)
        elif tipo == "sleep":
            v["minuti"] = _minuti(r.get("start"), r.get("end"))
            dettaglio = f"{v['ora']} - {v['fine']}" if v["fine"] else f"dalle {v['ora']}"
        elif tipo == "need":
            tn = str(r.get("type_need") or "").lower()
            v["bisogno"] = tn
            v["esito"] = r.get("name_need") or r.get("description")
            v["quantita"] = r.get("quantity_need")
            nomi = {"popo": "Cacca", "pipi": "Pipì", "pannolino": "Pannolino"}
            titolo = f"Cambio: {nomi.get(tn, tn.capitalize() or 'pannolino')}"
            dettaglio = str(v["esito"] or "")
        elif tipo == "activity":
            titolo = str(r.get("type_activity") or "Attività").capitalize()
            dettaglio = testo_pulito(r.get("description"), 3000)
            v["id_attivita"] = r.get("id_activity")
        elif tipo in ("entry", "exit"):
            chi = r.get("companion_fullname")
            if chi:
                v["accompagnatore"] = str(chi).title()
                v["parentela"] = r.get("companion_kinship")
                dettaglio = f"con {v['accompagnatore']}"
        else:
            dettaglio = testo_pulito(r.get("description"), 2000)
        v["titolo"] = titolo
        v["dettaglio"] = dettaglio
        file = r.get("files") or r.get("file")
        if file:
            lista = file if isinstance(file, list) else [file]
            media = []
            for x in lista:
                if isinstance(x, dict):
                    u = self.client.url_media(str(r.get("type_media") or "photo"), x.get("code") or r.get("code"), x.get("file") or x.get("name"))
                    if u:
                        media.append(u)
            if media:
                v["media"] = media
        return v

    def _elabora(self, f, oggi, diario, note, presenze, bacheca, non_letti, p) -> dict[str, Any]:
        d_oggi = oggi.isoformat()
        voci = [self._voce_diario(r) for r in diario]
        voci.sort(key=lambda x: (x.get("data") or "", x.get("ora") or ""))
        di_oggi = [v for v in voci if v.get("data") == d_oggi]

        # storico per giorno (più recente prima)
        giorni: dict[str, list] = {}
        for v in voci:
            giorni.setdefault(v.get("data") or "?", []).append(v)
        storico = []
        for g in sorted(giorni, reverse=True):
            lista = giorni[g]
            storico.append(self._riassunto_giorno(g, lista))

        # presenze di oggi
        pres_oggi = [x for x in presenze if str(x.get("date")) == d_oggi]
        entrata = next((x for x in pres_oggi if x.get("type") == "entry"), None)
        uscite = [x for x in pres_oggi if x.get("type") == "exit"]
        uscita = uscite[-1] if uscite else None
        assenza = next((x for x in pres_oggi if x.get("type") in ("absence", "absent")), None)
        ora_entrata = _ora(entrata.get("time")) if entrata else next((v["ora"] for v in di_oggi if v["tipo"] == "entry"), None)
        ora_uscita = _ora(uscita.get("time")) if uscita else next((v["ora"] for v in reversed(di_oggi) if v["tipo"] == "exit"), None)
        if ora_uscita:
            stato = "uscito"
        elif ora_entrata:
            stato = "all_asilo"
        elif assenza or any(v["tipo"] == "absence" for v in di_oggi):
            stato = "assente"
        elif oggi.weekday() >= 5:
            stato = "weekend"
        else:
            stato = "non_entrato"

        # presenze del mese
        giorni_presenti = sorted({str(x.get("date")) for x in presenze if x.get("type") == "entry"})

        oggi_info = self._riassunto_giorno(d_oggi, di_oggi)

        # messaggi
        msg_righe = (p.get("messaggi") or {}).get("rows") or []
        messaggi = []
        for m in msg_righe:
            allegati = m.get("attachments")
            if isinstance(allegati, str):
                try:
                    import json

                    allegati = json.loads(allegati)
                except ValueError:
                    allegati = []
            messaggi.append(
                {
                    "id": m.get("id_msg_main"),
                    "uuid": m.get("uuid"),
                    "titolo": testo_pulito(m.get("title"), 200),
                    "testo": testo_pulito(m.get("text"), 3000),
                    "da": (m.get("sender") or "").title(),
                    "data": m.get("date_add"),
                    "letto": str(m.get("view_receiver", m.get("view"))) == "1",
                    "urgente": str(m.get("urgent")) == "1",
                    "preferito": str(m.get("favorite")) == "1",
                    "automatico": str(m.get("automatic")) == "1",
                    "allegati": [
                        {"nome": a.get("name") or a.get("original_name") or a.get("file"), "file": a.get("file") or a.get("path")}
                        for a in (allegati or [])
                        if isinstance(a, dict)
                    ],
                }
            )
        try:
            n_non_letti = int(non_letti.get("notViewedReceived", non_letti.get("notViewed", 0)) or 0)
        except (TypeError, ValueError):
            n_non_letti = sum(1 for m in messaggi if not m["letto"])

        # foto e video
        def _media(lista, tipo):
            out = []
            for x in lista or []:
                u = self.client.url_media(tipo, x.get("code"), x.get("file"))
                out.append(
                    {
                        "data": x.get("date"),
                        "ora": _ora(x.get("time")),
                        "titolo": testo_pulito(x.get("title"), 200),
                        **(u or {}),
                    }
                )
            out.sort(key=lambda x: (x.get("data") or "", x.get("ora") or ""), reverse=True)
            return out

        foto = _media(p.get("foto"), "photo")
        video = _media(p.get("video"), "video")

        # menu
        menu_righe = p.get("menu") or []
        menu = []
        for r in menu_righe:
            sett = _menu_settimana(r)
            if sett:
                menu.extend(sett)
                continue
            piatti = []
            for k in ("dishes", "foods", "menu", "courses", "rows"):
                if r.get(k):
                    val = r[k]
                    if isinstance(val, dict):
                        piatti = [f"{a}: {b}" if not isinstance(b, (int, float)) else str(a) for a, b in val.items()]
                    elif isinstance(val, list):
                        piatti = [x.get("name") or x.get("title") or str(x) if isinstance(x, dict) else str(x) for x in val]
                    else:
                        piatti = [testo_pulito(val, 500)]
                    break
            menu.append(
                {
                    "data": r.get("date") or r.get("start") or r.get("day"),
                    "titolo": testo_pulito(r.get("title") or r.get("name"), 200),
                    "piatti": piatti,
                    "descrizione": testo_pulito(r.get("description"), 1000),
                }
            )
        menu_oggi = [m for m in menu if str(m.get("data") or "")[:10] == d_oggi]

        # eventi, chiusure, prenotazioni
        ev = p.get("eventi") or {}

        def _ev(lista, tipo):
            out = []
            for x in lista or []:
                inizio = x.get("start") or x.get("date") or x.get("from") or x.get("date_start")
                out.append(
                    {
                        "tipo": tipo,
                        "titolo": testo_pulito(x.get("title") or x.get("name") or x.get("description"), 200) or tipo.capitalize(),
                        "inizio": inizio,
                        "fine": x.get("end") or x.get("to") or x.get("date_end"),
                        "descrizione": testo_pulito(x.get("description") or x.get("note"), 1000),
                    }
                )
            return out

        eventi = _ev(ev.get("rows"), "evento") + _ev(ev.get("closures"), "chiusura") + _ev(ev.get("reservations"), "prenotazione")
        eventi.sort(key=lambda x: str(x.get("inizio") or ""))
        futuri = [e for e in eventi if str(e.get("fine") or e.get("inizio") or "")[:10] >= d_oggi]

        # fatture, documenti, richieste
        fat = p.get("fatture") or {}
        doc = p.get("documenti") or {}
        ric = p.get("richieste") or {}

        def _righe(blocco, campi=("title", "name", "number", "date", "total", "status", "type", "description")):
            out = []
            for x in (blocco.get("rows") if isinstance(blocco, dict) else blocco) or []:
                if isinstance(x, dict):
                    out.append({k: (testo_pulito(v, 300) if isinstance(v, str) else v) for k, v in x.items() if k in campi or k.startswith(("date", "total", "id_", "amount", "paid", "expir", "due"))})
            return out

        nome = f"{f.get('name') or ''} {f.get('surname') or ''}".strip().title()
        return {
            "id": f.get("id_student"),
            "uuid": f.get("uuid"),
            "nome": nome,
            "nome_breve": (f.get("name") or nome).title(),
            "foto_profilo": self.client.url_foto_persona(f.get("uuid")) if f.get("photo") else None,
            "stato": stato,
            "entrata": ora_entrata,
            "uscita": ora_uscita,
            "sezione": (entrata or {}).get("section") or next((x.get("section") for x in presenze if x.get("section")), None),
            "educatrice": next((v["educatrice"] for v in reversed(di_oggi) if v.get("educatrice")), None),
            "oggi": oggi_info,
            "diario_oggi": di_oggi,
            "storico": storico,
            "note": [
                {"data": n.get("date"), "testo": testo_pulito(n.get("note") or n.get("text"), 1000), "da": n.get("personal") or n.get("adult")}
                for n in note
                if isinstance(n, dict)
            ],
            "presenze_mese": giorni_presenti,
            "presenze_righe": [
                {"data": x.get("date"), "ora": _ora(x.get("time")), "tipo": x.get("type"), "metodo": x.get("method"), "da": (x.get("personal") or "").title()}
                for x in presenze[-60:]
            ],
            "bacheca": {k: v for k, v in (bacheca or {}).items() if k != "success"},
            "non_letti": n_non_letti,
            "messaggi": messaggi,
            "foto": foto,
            "video": video,
            "menu": menu,
            "menu_oggi": menu_oggi,
            "eventi": eventi,
            "eventi_futuri": futuri,
            "fatture": {
                "totale": fat.get("total"),
                "importo": fat.get("totalSum"),
                "incassato": fat.get("totalCollectionSum"),
                "da_inviare": fat.get("invoices_not_send"),
                "in_attesa": fat.get("invoices_sent_pending"),
                "righe": _righe(fat),
            },
            "documenti": _righe(doc),
            "richieste": _righe(ric),
        }

    def _riassunto_giorno(self, giorno: str, voci: list[dict]) -> dict[str, Any]:
        pranzo = [v for v in voci if v["tipo"] == "lunch"]
        merende = [v for v in voci if v["tipo"] == "snack"]
        nanne = [v for v in voci if v["tipo"] == "sleep"]
        cambi = [v for v in voci if v["tipo"] == "need"]
        attivita = [v for v in voci if v["tipo"] == "activity"]
        entrata = next((v["ora"] for v in voci if v["tipo"] == "entry"), None)
        uscita = next((v["ora"] for v in reversed(voci) if v["tipo"] == "exit"), None)
        minuti_nanna = sum(v.get("minuti") or 0 for v in nanne)
        return {
            "data": giorno,
            "entrata": entrata,
            "uscita": uscita,
            "pranzo": [c for v in pranzo for c in v.get("cibi", [])],
            "pranzo_quanto": _media_porzioni([c for v in pranzo for c in v.get("cibi", [])]),
            "merende": [{"ora": v["ora"], "cibi": v.get("cibi", []), "quanto": v.get("quanto")} for v in merende],
            "nanna_minuti": minuti_nanna,
            "nanne": [{"dalle": v["ora"], "alle": v["fine"], "minuti": v.get("minuti")} for v in nanne],
            "cambi": len(cambi),
            "cacche": sum(1 for v in cambi if v.get("bisogno") == "popo"),
            "pipi": sum(1 for v in cambi if v.get("bisogno") == "pipi"),
            "attivita": [{"ora": v["ora"], "fine": v["fine"], "titolo": v["titolo"], "descrizione": v["dettaglio"]} for v in attivita],
            "voci": len(voci),
            "ultima": voci[-1] if voci else None,
        }

    # ----------------------------------------------------------------- novità
    async def _novita(self, figli: dict[str, Any]) -> None:
        """Lancia un evento HA per ogni novità (diario, messaggio, foto, video, evento)."""
        assert self._visti is not None
        primo_giro = not self._visti
        cambiato = False
        for fid, d in figli.items():
            elenchi = {
                "diario": [(v["codice"], v) for v in d["diario_oggi"]],
                "messaggio": [(str(m.get("id") or m.get("uuid")), m) for m in d["messaggi"]],
                "foto": [(str(x.get("foto") or x.get("anteprima")), x) for x in d["foto"]],
                "video": [(str(x.get("video")), x) for x in d["video"]],
                "evento": [(f"{e['tipo']}|{e['inizio']}|{e['titolo']}", e) for e in d["eventi"]],
            }
            for tipo, coppie in elenchi.items():
                chiave = f"{fid}|{tipo}"
                visti = set(self._visti.get(chiave, []))
                nuovi = [(k, v) for k, v in coppie if k and k not in visti]
                if not nuovi:
                    continue
                cambiato = True
                if not primo_giro and chiave in self._visti:
                    for _k, v in nuovi:
                        self.hass.bus.async_fire(
                            EVENTO_NOVITA,
                            {"tipo": tipo, "figlio": d["nome"], "id_figlio": d["id"], "dati": v},
                        )
                self._visti[chiave] = (list(visti) + [k for k, _ in nuovi])[-400:]
        if cambiato:
            await self._store.async_save(self._visti)
