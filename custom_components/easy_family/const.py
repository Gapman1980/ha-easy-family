"""Costanti per Easy Family (Easy.School di iRoma)."""

DOMAIN = "easy_family"

API_URL = "https://api.easy.school"
MEDIA_URL = "https://production.media-v3.easy.school"

CONF_CODE = "code"
CONF_PANNELLO = "pannello"

VERSIONE = "1.0.2"
# card e pannello laterale serviti dall'integrazione stessa
URL_BASE = "/easy_family_static"
PANNELLO_URL = "easy-family"

# Aggiornamento continuo: ogni 30 secondi nelle ore di asilo, ogni minuto il resto del tempo
INTERVALLO_ASILO_SEC = 30
INTERVALLO_RIPOSO_SEC = 60
ORA_INIZIO_ASILO = 7
ORA_FINE_ASILO = 19
# Sezioni pesanti (messaggi, foto, menu, eventi, fatture, documenti)
INTERVALLO_PESANTI_MIN = 3

GIORNI_STORICO = 14

EVENTO_NOVITA = f"{DOMAIN}_novita"

# Quanto ha mangiato: valore 0-4 dato dalle educatrici
PORZIONI = {
    0: "Niente",
    1: "Poco",
    2: "Metà",
    3: "Quasi tutto",
    4: "Tutto",
    5: "Bis",
}

TIPI_DIARIO = {
    "entry": "Entrata",
    "exit": "Uscita",
    "snack": "Merenda",
    "lunch": "Pranzo",
    "sleep": "Nanna",
    "need": "Cambio",
    "activity": "Attività",
    "note": "Nota",
    "media": "Foto",
    "absence": "Assenza",
}

ICONE_DIARIO = {
    "entry": "mdi:login",
    "exit": "mdi:logout",
    "snack": "mdi:food-apple",
    "lunch": "mdi:silverware-fork-knife",
    "sleep": "mdi:sleep",
    "need": "mdi:baby-face-outline",
    "activity": "mdi:palette",
    "note": "mdi:note-text",
    "media": "mdi:image",
    "absence": "mdi:account-off",
}
