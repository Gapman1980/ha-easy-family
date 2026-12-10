"""Tasto: aggiorna subito tutto da Easy."""
from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity import EasyEntity


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    coordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(EasyAggiorna(coordinator, fid) for fid in (coordinator.data or {}).get("figli", {}))


class EasyAggiorna(EasyEntity, ButtonEntity):
    def __init__(self, coordinator, fid: str) -> None:
        super().__init__(coordinator, fid, "aggiorna", "Aggiorna da Easy", "mdi:cloud-refresh")
        self._attr_translation_key = "aggiorna"

    async def async_press(self) -> None:
        self.coordinator.forza_tutto()
        await self.coordinator.async_request_refresh()
