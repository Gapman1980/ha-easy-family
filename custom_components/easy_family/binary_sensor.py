"""Sensore binario: il bambino è al nido adesso."""
from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity import EasyEntity


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    coordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(EasyAllAsilo(coordinator, fid) for fid in (coordinator.data or {}).get("figli", {}))


class EasyAllAsilo(EasyEntity, BinarySensorEntity):
    _attr_device_class = BinarySensorDeviceClass.PRESENCE

    def __init__(self, coordinator, fid: str) -> None:
        super().__init__(coordinator, fid, "all_asilo", "All'asilo", "mdi:school")
        self._attr_translation_key = "all_asilo"

    @property
    def is_on(self) -> bool | None:
        f = self.figlio
        return None if f is None else f.get("stato") == "all_asilo"

    @property
    def extra_state_attributes(self):
        f = self.figlio or {}
        return {"entrata": f.get("entrata"), "uscita": f.get("uscita")}
