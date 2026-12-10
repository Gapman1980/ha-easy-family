"""Easy Family (Easy.School di iRoma) per Home Assistant."""
from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_EMAIL, CONF_PASSWORD, Platform
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ConfigEntryAuthFailed, ConfigEntryNotReady
from homeassistant.helpers.aiohttp_client import async_create_clientsession

from .api import EasyAuthError, EasyClient, EasyError
from .const import CONF_CODE, CONF_PANNELLO, DOMAIN, PANNELLO_URL, URL_BASE, VERSIONE
from .coordinator import EasyCoordinator

_LOGGER = logging.getLogger(__name__)

PIATTAFORME = [Platform.SENSOR, Platform.BINARY_SENSOR, Platform.EVENT, Platform.BUTTON]
CARD_JS = f"{URL_BASE}/easy-family-card.js?v={VERSIONE}"


async def _frontend(hass: HomeAssistant) -> None:
    """La card si carica da sola in ogni dashboard: niente risorse da aggiungere a mano."""
    stato = hass.data.setdefault(f"{DOMAIN}_frontend", {})
    if stato.get("card"):
        return
    await hass.http.async_register_static_paths(
        [StaticPathConfig(URL_BASE, str(Path(__file__).parent / "www"), cache_headers=False)]
    )
    frontend.add_extra_js_url(hass, CARD_JS)
    stato["card"] = True


async def _pannello(hass: HomeAssistant) -> None:
    """Voce 'Asilo' nella barra laterale, se almeno un account la vuole."""
    stato = hass.data.setdefault(f"{DOMAIN}_frontend", {})
    voglio = any(e.options.get(CONF_PANNELLO, True) for e in hass.config_entries.async_entries(DOMAIN) if not e.disabled_by)
    if voglio and not stato.get("pannello"):
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=PANNELLO_URL,
            webcomponent_name="easy-family-panel",
            module_url=CARD_JS,
            sidebar_title="Asilo",
            sidebar_icon="mdi:teddy-bear",
            require_admin=False,
            config={},
        )
        stato["pannello"] = True
    elif not voglio and stato.get("pannello"):
        frontend.async_remove_panel(hass, PANNELLO_URL)
        stato["pannello"] = False


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    sessione = async_create_clientsession(hass)
    client = EasyClient(sessione, entry.data[CONF_EMAIL], entry.data[CONF_PASSWORD], entry.data.get(CONF_CODE, ""))
    try:
        await client.login()
    except EasyAuthError as err:
        raise ConfigEntryAuthFailed(str(err)) from err
    except EasyError as err:
        raise ConfigEntryNotReady(str(err)) from err

    coordinator = EasyCoordinator(hass, entry, client)
    await coordinator.async_config_entry_first_refresh()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PIATTAFORME)
    entry.async_on_unload(entry.add_update_listener(_opzioni_cambiate))

    await _frontend(hass)
    await _pannello(hass)

    if not hass.services.has_service(DOMAIN, "aggiorna"):

        async def _aggiorna(call: ServiceCall) -> None:
            for c in hass.data.get(DOMAIN, {}).values():
                c.forza_tutto()
                await c.async_request_refresh()

        hass.services.async_register(DOMAIN, "aggiorna", _aggiorna)
    return True


async def _opzioni_cambiate(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await _pannello(hass)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PIATTAFORME)
    if ok:
        hass.data[DOMAIN].pop(entry.entry_id, None)
        if not hass.data[DOMAIN]:
            hass.services.async_remove(DOMAIN, "aggiorna")
            stato = hass.data.get(f"{DOMAIN}_frontend", {})
            if stato.get("pannello"):
                frontend.async_remove_panel(hass, PANNELLO_URL)
                stato["pannello"] = False
    return ok
