"""Configurazione da interfaccia: email, password e codice struttura."""
from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.const import CONF_EMAIL, CONF_PASSWORD
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_create_clientsession

from .api import EasyAuthError, EasyClient, EasyError
from .const import CONF_CODE, CONF_PANNELLO, DOMAIN


def _schema(email: str = "", codice: str = "") -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(CONF_CODE, default=codice): str,
            vol.Required(CONF_EMAIL, default=email): str,
            vol.Required(CONF_PASSWORD): str,
        }
    )


class EasyConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry) -> EasyOptionsFlow:
        return EasyOptionsFlow()

    async def _prova(self, dati: dict[str, Any]) -> tuple[EasyClient | None, str | None]:
        client = EasyClient(
            async_create_clientsession(self.hass), dati[CONF_EMAIL], dati[CONF_PASSWORD], dati.get(CONF_CODE, "")
        )
        try:
            await client.login()
        except EasyAuthError:
            return None, "invalid_auth"
        except EasyError:
            return None, "cannot_connect"
        if not client.figli:
            return None, "no_students"
        return client, None

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        errori: dict[str, str] = {}
        if user_input is not None:
            user_input[CONF_CODE] = user_input[CONF_CODE].strip().lower()
            client, err = await self._prova(user_input)
            if err:
                errori["base"] = err
            else:
                await self.async_set_unique_id(f"{user_input[CONF_EMAIL].strip().lower()}|{client.dominio}")
                self._abort_if_unique_id_configured()
                figli = ", ".join(str(f.get("name", "")).title() for f in client.figli)
                titolo = f"Easy {client.school.get('name') or client.dominio} ({figli})"
                return self.async_create_entry(title=titolo[:80], data=user_input)
        return self.async_show_form(
            step_id="user",
            data_schema=_schema(
                (user_input or {}).get(CONF_EMAIL, ""), (user_input or {}).get(CONF_CODE, "")
            ),
            errors=errori,
        )

    async def async_step_reauth(self, entry_data: Mapping[str, Any]):
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None):
        entry = self._get_reauth_entry()
        errori: dict[str, str] = {}
        if user_input is not None:
            dati = {**entry.data, **user_input}
            dati[CONF_CODE] = dati[CONF_CODE].strip().lower()
            _client, err = await self._prova(dati)
            if err:
                errori["base"] = err
            else:
                return self.async_update_reload_and_abort(entry, data=dati)
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=_schema(entry.data.get(CONF_EMAIL, ""), entry.data.get(CONF_CODE, "")),
            errors=errori,
        )


class EasyOptionsFlow(config_entries.OptionsFlow):
    """Opzioni: pannello 'Asilo' nella barra laterale si'/no."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None):
        if user_input is not None:
            return self.async_create_entry(data=user_input)
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {vol.Required(CONF_PANNELLO, default=self.config_entry.options.get(CONF_PANNELLO, True)): bool}
            ),
        )
