"""Entità evento: una novità per ogni voce di diario, messaggio, foto, video o evento nuovo."""
from __future__ import annotations

from homeassistant.components.event import EventEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, EVENTO_NOVITA
from .entity import EasyEntity

TIPI = ["diario", "messaggio", "foto", "video", "evento"]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    coordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(EasyNovita(coordinator, fid) for fid in (coordinator.data or {}).get("figli", {}))


class EasyNovita(EasyEntity, EventEntity):
    _attr_event_types = TIPI

    def __init__(self, coordinator, fid: str) -> None:
        super().__init__(coordinator, fid, "novita", "Novità", "mdi:bell-ring")
        self._attr_translation_key = "novita"

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()

        @callback
        def _arrivato(ev: Event) -> None:
            if str(ev.data.get("id_figlio")) != self._fid:
                return
            dati = ev.data.get("dati") or {}
            attr = {k: v for k, v in dati.items() if not isinstance(v, (list, dict))}
            self._trigger_event(ev.data.get("tipo", "diario"), attr)
            self.async_write_ha_state()

        self.async_on_remove(self.hass.bus.async_listen(EVENTO_NOVITA, _arrivato))
