"""Client per le API di Easy.School (app Easy Family, iRoma S.r.l.).

Ricavato dalla web app dei genitori (https://<struttura>.easy.school).
Le credenziali restano nella config entry di Home Assistant e non vengono mai scritte nei log.
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import time
from typing import Any

import aiohttp

from .const import API_URL, MEDIA_URL

_LOGGER = logging.getLogger(__name__)

TIMEOUT = aiohttp.ClientTimeout(total=40)


class EasyError(Exception):
    """Errore generico Easy."""


class EasyAuthError(EasyError):
    """Credenziali o codice struttura non validi."""


def _b64(testo: str) -> str:
    return base64.b64encode(testo.encode()).decode()


def _jwt_scadenza(token: str | None) -> float:
    """Ritorna la scadenza (epoch) del JWT, 0 se non leggibile."""
    if not token or token.count(".") != 2:
        return 0
    try:
        parte = token.split(".")[1]
        parte += "=" * (-len(parte) % 4)
        dati = json.loads(base64.urlsafe_b64decode(parte))
        return float(dati.get("exp") or 0)
    except Exception:  # noqa: BLE001
        return 0


class EasyClient:
    """Sessione autenticata verso api.easy.school."""

    def __init__(self, session: aiohttp.ClientSession, email: str, password: str, code: str) -> None:
        self._session = session
        self._email = email.strip()
        self._password = password
        self._code = (code or "").strip().lower()
        self._lock = asyncio.Lock()
        self.token: str | None = None
        self.scadenza: float = 0
        self.domain_b64: str | None = None
        self.school_uuid: str | None = None
        self.school: dict[str, Any] = {}
        self.schools: list[dict[str, Any]] = []
        self.ruolo: str = "adult"
        self.utente: dict[str, Any] = {}
        self.figli: list[dict[str, Any]] = []

    # ------------------------------------------------------------------ login
    @property
    def dominio(self) -> str:
        """Nome della struttura in chiaro (es. miascuola)."""
        if self.domain_b64:
            try:
                return base64.b64decode(self.domain_b64 + "=" * (-len(self.domain_b64) % 4)).decode()
            except Exception:  # noqa: BLE001
                pass
        return self._code

    def _base_headers(self) -> dict[str, str]:
        h = {"easy-api": "1", "easy-language": "IT", "Accept": "*/*"}
        if self.dominio:
            h["Origin"] = f"https://{self.dominio}.easy.school"
            h["Referer"] = f"https://{self.dominio}.easy.school/"
        return h

    def _leggi_login(self, j: dict[str, Any]) -> None:
        if j.get("token"):
            self.token = j["token"]
            self.scadenza = _jwt_scadenza(self.token)
        if j.get("domain"):
            self.domain_b64 = j["domain"]
        if j.get("type"):
            self.ruolo = j["type"]
        scuole = j.get("school")
        if isinstance(scuole, list) and scuole:
            self.schools = scuole
            scelta = scuole[0]
            for s in scuole:
                if self._code and self._code in (str(s.get("domain", "")).lower(), str(s.get("code", "")).lower()):
                    scelta = s
            self.school = scelta
            self.school_uuid = scelta.get("uuid") or self.school_uuid
        elif isinstance(scuole, dict) and scuole.get("uuid"):
            self.school = scuole
            self.school_uuid = scuole["uuid"]
        utente = j.get("user")
        if isinstance(utente, dict):
            self.utente = {k: v for k, v in utente.items() if k not in ("password", "token")}
            if isinstance(utente.get("students"), list):
                self.figli = utente["students"]

    async def login(self) -> None:
        """Accesso con email, password e codice struttura."""
        dati = {"email": self._email, "password": self._password}
        if self._code:
            dati["code"] = self._code
        try:
            async with self._session.post(
                f"{API_URL}/login", data=dati, headers=self._base_headers(), timeout=TIMEOUT
            ) as r:
                testo = await r.text()
        except aiohttp.ClientError as err:
            raise EasyError(f"Easy non raggiungibile: {err}") from err
        try:
            j = json.loads(testo)
        except ValueError as err:
            raise EasyError(f"Risposta login non valida (HTTP {r.status})") from err
        if not j.get("success") or not j.get("token"):
            raise EasyAuthError(str(j.get("error") or "Accesso rifiutato"))
        self._leggi_login(j)
        # Alcune strutture completano i dati (dominio, figli) solo con loginByToken
        if not self.domain_b64 or not self.figli or not self.school_uuid:
            await self._login_by_token()
        if not self.domain_b64 and self._code:
            self.domain_b64 = _b64(self._code)
        _LOGGER.debug(
            "Easy: accesso ok, struttura %s, figli %s, token valido fino a %s",
            self.dominio, len(self.figli), time.strftime("%Y-%m-%d", time.localtime(self.scadenza)) if self.scadenza else "?",
        )

    async def _login_by_token(self) -> None:
        h = self._base_headers()
        h["easy-token"] = self.token or ""
        if self.school_uuid:
            h["easy-school"] = self.school_uuid
        try:
            async with self._session.post(
                f"{API_URL}/login/loginByToken", data={"school": self.school_uuid or ""}, headers=h, timeout=TIMEOUT
            ) as r:
                j = await r.json(content_type=None)
        except (aiohttp.ClientError, ValueError) as err:
            _LOGGER.debug("Easy: loginByToken non riuscito: %s", err)
            return
        if isinstance(j, dict) and j.get("success"):
            self._leggi_login(j)

    async def assicura_login(self) -> None:
        async with self._lock:
            if not self.token or (self.scadenza and self.scadenza - time.time() < 86400):
                await self.login()

    # --------------------------------------------------------------- richieste
    async def richiesta(
        self,
        metodo: str,
        percorso: str,
        dati: dict[str, Any] | None = None,
        figlio: int | str | None = None,
        _riprova: bool = True,
    ) -> Any:
        await self.assicura_login()
        h = self._base_headers()
        h.update(
            {
                "easy-token": self.token or "",
                "easy-school": self.school_uuid or "",
                "easy-domain": self.domain_b64 or "",
                "easy-role": self.ruolo or "adult",
            }
        )
        if figlio is not None:
            h["easy-student"] = str(figlio)
        corpo = None
        if dati is not None:
            corpo = {k: (json.dumps(v) if isinstance(v, (list, dict)) else str(v)) for k, v in dati.items()}
        try:
            async with self._session.request(
                metodo, f"{API_URL}/{percorso}", data=corpo, headers=h, timeout=TIMEOUT
            ) as r:
                stato = r.status
                testo = await r.text()
        except aiohttp.ClientError as err:
            raise EasyError(f"{percorso}: {err}") from err
        try:
            j = json.loads(testo) if testo else {}
        except ValueError:
            j = {"success": False, "error": f"risposta non JSON ({len(testo)} car.)"}
        errore = str(j.get("error", "")) if isinstance(j, dict) else ""
        scaduto = stato == 401 or (
            isinstance(j, dict) and j.get("success") is False and any(p in errore.lower() for p in ("token", "sessione", "autorizz", "login"))
        )
        if scaduto and _riprova:
            _LOGGER.debug("Easy: sessione scaduta su %s, nuovo accesso", percorso)
            self.token = None
            return await self.richiesta(metodo, percorso, dati, figlio, _riprova=False)
        if stato >= 400:
            raise EasyError(f"{percorso}: HTTP {stato} {errore}".strip())
        return j

    async def get(self, percorso: str, figlio: int | str | None = None) -> Any:
        return await self.richiesta("GET", percorso, None, figlio)

    async def post(self, percorso: str, dati: dict[str, Any] | None = None, figlio: int | str | None = None) -> Any:
        return await self.richiesta("POST", percorso, dati or {}, figlio)

    # ---------------------------------------------------------------- sezioni
    async def diario(self, figlio: int, da: str, a: str) -> list[dict]:
        j = await self.post(f"parents/journal/student/{figlio}", {"start": da, "end": a, "limit": 300, "page": 0}, figlio)
        return list(j.get("rows") or [])

    async def note_diario(self, figlio: int, da: str, a: str) -> list[dict]:
        j = await self.post(f"parents/journal_notes/student/{figlio}", {"start": da, "end": a}, figlio)
        return list(j.get("rows") or j.get("notes") or [])

    async def presenze(self, figlio: int, da: str, a: str) -> list[dict]:
        j = await self.get(f"parents/presence/studentRegistrationByAdult/{da}/{a}/{figlio}", figlio)
        return list(j.get("rows") or [])

    async def bacheca(self, figlio: int, giorno: str) -> dict:
        return await self.get(f"parents/home/adultBoard/{giorno}", figlio)

    async def non_letti(self, figlio: int) -> dict:
        return await self.get("msg_main/notViewed", figlio)

    async def messaggi(self, figlio: int, quanti: int = 25) -> dict:
        return await self.post(
            "msg_main/received",
            {"title": "", "text": "", "personal": [], "adult": [], "student": [], "date_add": "", "page": 0, "limit": quanti},
            figlio,
        )

    async def media(self, figlio: int, da: str, a: str, tipo: str) -> list[dict]:
        j = await self.post(f"parents/media/all/{da}/{a}/{tipo}", {"page": 0, "limit": 100}, figlio)
        return list(j.get("files") or j.get("rows") or [])

    async def menu(self, figlio: int, da: str, a: str) -> list[dict]:
        j = await self.post(f"parents/menu_season/calendar/{da}/{a}", {}, figlio)
        return list(j.get("rows") or [])

    async def eventi(self, figlio: int, da: str, a: str) -> dict:
        return await self.post("event", {"slot_partecipant": "all", "from": da, "to": a}, figlio)

    async def fatture(self, figlio: int, anno: int) -> dict:
        return await self.post("parents/invoice", {"page": 0, "limit": 50, "year": anno, "id_student": figlio}, figlio)

    async def documenti(self, figlio: int) -> dict:
        return await self.post("parents/document", {"page": 0, "limit": 50, "type": "document"}, figlio)

    async def richieste(self, figlio: int) -> dict:
        return await self.post("parents/claims/adult", {"page": 0, "limit": 50}, figlio)

    # ------------------------------------------------------------------ media
    def url_media(self, tipo: str, code: str | None, file: str | None) -> dict[str, str] | None:
        """URL pubblici di foto e video (come fa la web app)."""
        if not code or not file:
            return None
        base = f"{MEDIA_URL}/{self.dominio}/media/{tipo}/{code}"
        if tipo == "video":
            return {"video": f"{base}/{file}", "anteprima": f"{base}/thumbnail/{file}.jpg"}
        return {"anteprima": f"{base}/thumbnail/{file}.jpg", "foto": f"{base}/high/{file}.jpg"}

    def url_foto_persona(self, uuid: str | None, tipo: str = "student") -> str | None:
        """Foto profilo (tipo student, adult o personal)."""
        if not uuid:
            return None
        return f"{MEDIA_URL}/{self.dominio}/photo/{tipo}/{uuid}"
