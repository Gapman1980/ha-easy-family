"""Entità base: un dispositivo per ogni figlio."""
from __future__ import annotations

from typing import Any

from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import EasyCoordinator


class EasyEntity(CoordinatorEntity[EasyCoordinator]):
    _attr_has_entity_name = True

    def __init__(self, coordinator: EasyCoordinator, id_figlio: str, chiave: str, nome: str, icona: str | None = None) -> None:
        super().__init__(coordinator)
        self._fid = str(id_figlio)
        self._attr_unique_id = f"{coordinator.entry.entry_id}_{self._fid}_{chiave}"
        self._attr_name = nome
        if icona:
            self._attr_icon = icona
        f = self.figlio or {}
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, f"{coordinator.client.dominio}_{self._fid}")},
            name=f"Asilo {f.get('nome_breve') or self._fid}",
            manufacturer="iRoma - Easy.School",
            model=str(coordinator.data.get("struttura") if coordinator.data else "Easy Family"),
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=f"https://{coordinator.client.dominio}.easy.school/",
        )

    @property
    def figlio(self) -> dict[str, Any] | None:
        if not self.coordinator.data:
            return None
        return self.coordinator.data.get("figli", {}).get(self._fid)

    @property
    def available(self) -> bool:
        return super().available and self.figlio is not None
