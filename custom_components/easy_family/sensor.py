"""Sensori Easy Family: la giornata al nido, messaggi, foto, menu, eventi, fatture."""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorEntityDescription
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .entity import EasyEntity

STATI = {
    "all_asilo": "All'asilo",
    "uscito": "Uscito",
    "assente": "Assente",
    "non_entrato": "Non ancora entrato",
    "weekend": "A casa",
}


def _ultima_voce(f: dict) -> str | None:
    u = (f.get("oggi") or {}).get("ultima")
    if not u:
        return None
    testo = u.get("titolo") or u.get("nome")
    if u.get("dettaglio") and u.get("tipo") not in ("activity",):
        testo = f"{testo}: {u['dettaglio']}"
    return f"{u.get('ora') or ''} {testo}".strip()[:250]


def _pranzo(f: dict) -> str | None:
    o = f.get("oggi") or {}
    if not o.get("pranzo"):
        return None
    return o.get("pranzo_quanto") or "Mangiato"


def _merende(f: dict) -> int:
    return len((f.get("oggi") or {}).get("merende") or [])


def _menu_oggi(f: dict) -> str | None:
    m = f.get("menu_oggi") or []
    if not m:
        return None
    piatti = [p for x in m for p in (x.get("piatti") or [])]
    testo = ", ".join(piatti) or m[0].get("titolo") or m[0].get("descrizione")
    return (testo or "Menu")[:250]


def _prossimo(f: dict) -> str | None:
    e = f.get("eventi_futuri") or []
    if not e:
        return None
    x = e[0]
    return f"{str(x.get('inizio') or '')[:10]} {x.get('titolo')}".strip()[:250]


def _ultimo_msg(f: dict) -> str | None:
    m = f.get("messaggi") or []
    return (m[0].get("titolo") or "Messaggio")[:250] if m else None


@dataclass(frozen=True, kw_only=True)
class EasyDescr(SensorEntityDescription):
    valore: Callable[[dict], Any]
    attributi: Callable[[dict], dict[str, Any]] | None = None


SENSORI: tuple[EasyDescr, ...] = (
    EasyDescr(
        key="stato",
        name="Stato",
        icon="mdi:human-child",
        device_class=SensorDeviceClass.ENUM,
        options=list(STATI),
        valore=lambda f: f.get("stato"),
        attributi=lambda f: {
            "testo": STATI.get(f.get("stato"), f.get("stato")),
            "entrata": f.get("entrata"),
            "uscita": f.get("uscita"),
            "sezione": f.get("sezione"),
            "educatrice": f.get("educatrice"),
            "nome": f.get("nome"),
            "foto_profilo": f.get("foto_profilo"),
        },
    ),
    EasyDescr(key="entrata", name="Entrata", icon="mdi:login", valore=lambda f: f.get("entrata")),
    EasyDescr(key="uscita", name="Uscita", icon="mdi:logout", valore=lambda f: f.get("uscita")),
    EasyDescr(
        key="diario_oggi",
        name="Diario di oggi",
        icon="mdi:notebook-heart",
        native_unit_of_measurement="voci",
        valore=lambda f: len(f.get("diario_oggi") or []),
        attributi=lambda f: {"riassunto": {k: v for k, v in (f.get("oggi") or {}).items() if k != "ultima"}, "voci": f.get("diario_oggi") or []},
    ),
    EasyDescr(
        key="ultimo_evento",
        name="Ultimo evento",
        icon="mdi:timeline-clock",
        valore=_ultima_voce,
        attributi=lambda f: {"voce": (f.get("oggi") or {}).get("ultima")},
    ),
    EasyDescr(
        key="pranzo",
        name="Pranzo",
        icon="mdi:silverware-fork-knife",
        valore=_pranzo,
        attributi=lambda f: {"piatti": (f.get("oggi") or {}).get("pranzo") or []},
    ),
    EasyDescr(
        key="merende",
        name="Merende",
        icon="mdi:food-apple",
        valore=_merende,
        attributi=lambda f: {"merende": (f.get("oggi") or {}).get("merende") or []},
    ),
    EasyDescr(
        key="nanna",
        name="Nanna",
        icon="mdi:sleep",
        native_unit_of_measurement=UnitOfTime.MINUTES,
        device_class=SensorDeviceClass.DURATION,
        valore=lambda f: (f.get("oggi") or {}).get("nanna_minuti") or 0,
        attributi=lambda f: {"nanne": (f.get("oggi") or {}).get("nanne") or []},
    ),
    EasyDescr(
        key="cambi",
        name="Cambi",
        icon="mdi:baby-face-outline",
        valore=lambda f: (f.get("oggi") or {}).get("cambi") or 0,
        attributi=lambda f: {
            "cacche": (f.get("oggi") or {}).get("cacche"),
            "pipi": (f.get("oggi") or {}).get("pipi"),
            "dettaglio": [v for v in (f.get("diario_oggi") or []) if v.get("tipo") == "need"],
        },
    ),
    EasyDescr(
        key="attivita",
        name="Attività",
        icon="mdi:palette",
        valore=lambda f: ", ".join(a["titolo"] for a in (f.get("oggi") or {}).get("attivita") or [])[:250] or None,
        attributi=lambda f: {"attivita": (f.get("oggi") or {}).get("attivita") or []},
    ),
    EasyDescr(
        key="storico",
        name="Storico diario",
        icon="mdi:calendar-text",
        native_unit_of_measurement="giorni",
        valore=lambda f: len(f.get("storico") or []),
        attributi=lambda f: {"giorni": f.get("storico") or [], "note": f.get("note") or []},
    ),
    EasyDescr(
        key="presenze_mese",
        name="Presenze del mese",
        icon="mdi:calendar-check",
        native_unit_of_measurement="giorni",
        valore=lambda f: len(f.get("presenze_mese") or []),
        attributi=lambda f: {"giorni": f.get("presenze_mese") or [], "registrazioni": f.get("presenze_righe") or []},
    ),
    EasyDescr(
        key="messaggi_non_letti",
        name="Messaggi non letti",
        icon="mdi:email-alert",
        native_unit_of_measurement="messaggi",
        valore=lambda f: f.get("non_letti") or 0,
        attributi=lambda f: {"messaggi": f.get("messaggi") or []},
    ),
    EasyDescr(
        key="ultimo_messaggio",
        name="Ultimo messaggio",
        icon="mdi:email-newsletter",
        valore=_ultimo_msg,
        attributi=lambda f: {"messaggio": (f.get("messaggi") or [None])[0]},
    ),
    EasyDescr(
        key="foto",
        name="Foto",
        icon="mdi:image-multiple",
        native_unit_of_measurement="foto",
        valore=lambda f: len(f.get("foto") or []),
        attributi=lambda f: {"foto": (f.get("foto") or [])[:60], "ultima": (f.get("foto") or [None])[0]},
    ),
    EasyDescr(
        key="video",
        name="Video",
        icon="mdi:video",
        native_unit_of_measurement="video",
        valore=lambda f: len(f.get("video") or []),
        attributi=lambda f: {"video": (f.get("video") or [])[:30]},
    ),
    EasyDescr(
        key="menu_oggi",
        name="Menu di oggi",
        icon="mdi:food",
        valore=_menu_oggi,
        attributi=lambda f: {"oggi": f.get("menu_oggi") or [], "mese": f.get("menu") or []},
    ),
    EasyDescr(
        key="prossimo_evento",
        name="Prossimo evento",
        icon="mdi:calendar-star",
        valore=_prossimo,
        attributi=lambda f: {"eventi": f.get("eventi_futuri") or [], "tutti": f.get("eventi") or []},
    ),
    EasyDescr(
        key="fatture",
        name="Fatture",
        icon="mdi:receipt-text",
        valore=lambda f: (f.get("fatture") or {}).get("totale") or 0,
        attributi=lambda f: f.get("fatture") or {},
    ),
    EasyDescr(
        key="documenti",
        name="Documenti",
        icon="mdi:file-document-multiple",
        valore=lambda f: len(f.get("documenti") or []),
        attributi=lambda f: {"documenti": f.get("documenti") or []},
    ),
    EasyDescr(
        key="richieste",
        name="Richieste",
        icon="mdi:clipboard-text",
        valore=lambda f: len(f.get("richieste") or []),
        attributi=lambda f: {"richieste": f.get("richieste") or [], "bacheca": f.get("bacheca") or {}},
    ),
)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    coordinator = hass.data[DOMAIN][entry.entry_id]
    entita: list[SensorEntity] = []
    for fid in (coordinator.data or {}).get("figli", {}):
        entita.extend(EasySensor(coordinator, fid, d) for d in SENSORI)
        entita.append(EasyAggiornato(coordinator, fid))
    async_add_entities(entita)


class EasySensor(EasyEntity, SensorEntity):
    # Attributi grandi: servono alla card, non al database
    _unrecorded_attributes = frozenset(
        {
            "riassunto", "voci", "voce", "piatti", "merende", "nanne", "dettaglio", "attivita", "giorni", "note",
            "registrazioni", "messaggi", "messaggio", "foto", "ultima", "video", "oggi", "mese", "eventi", "tutti",
            "righe", "documenti", "richieste", "bacheca",
        }
    )

    def __init__(self, coordinator, fid: str, descr: EasyDescr) -> None:
        super().__init__(coordinator, fid, descr.key, descr.name)
        self.entity_description = descr
        self._attr_translation_key = descr.key

    @property
    def native_value(self):
        f = self.figlio
        return self.entity_description.valore(f) if f else None

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        f = self.figlio
        if not f or not self.entity_description.attributi:
            return None
        return self.entity_description.attributi(f)


class EasyAggiornato(EasyEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, coordinator, fid: str) -> None:
        super().__init__(coordinator, fid, "aggiornato", "Ultimo aggiornamento", "mdi:cloud-sync")
        self._attr_translation_key = "aggiornato"

    @property
    def native_value(self):
        v = (self.coordinator.data or {}).get("aggiornato")
        return dt_util.parse_datetime(v) if v else None

    @property
    def extra_state_attributes(self):
        d = self.coordinator.data or {}
        return {"struttura": d.get("struttura"), "dominio": d.get("dominio"), "errori": d.get("errori") or []}
