# Easy Family → Home Assistant

![Easy Family for Home Assistant](docs/images/copertina.png)

**[Italiano](#italiano) · [English](#english)**

Integrazione non ufficiale per Home Assistant dell'app per genitori **Easy Family** (piattaforma **Easy.School**, usata da molti asili nido e scuole dell'infanzia in Italia).
Unofficial Home Assistant integration for the **Easy Family** parents app (**Easy.School** platform, used by many Italian nurseries and preschools).

[![Apri in HACS / Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Gapman1980&repository=ha-easy-family&category=integration)
[![Aggiungi l'integrazione / Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=easy_family)

---

## Italiano

### Cosa fa
- 🏫 **Entrata e uscita** del bambino appena l'educatrice le segna, con sensore *All'asilo* (presenza)
- 📒 **Diario di oggi** a linea del tempo: merenda, **pranzo piatto per piatto** (quanto ha mangiato), **nanna** con orari, **cambi**, **attività** con il testo delle educatrici
- ✉️ **Messaggi** dall'asilo (non letti, urgenti, allegati)
- 📸 **Foto e video** pubblicati dalle educatrici
- 📅 **Presenze del mese**, **storico** degli ultimi giorni, **eventi e chiusure**, **menu**, **fatture e documenti**
- 🔔 Entità **evento** *Novità* per le automazioni: una notifica per ogni voce di diario, messaggio, foto, video o evento nuovo
- 🧸 **Card già pronta, caricata in automatico**: niente risorse da aggiungere, niente altre card da installare
- 📱 Pannello **"Asilo"** nella barra laterale con la giornata completa (si può togliere dalle opzioni)
- 👨‍👩‍👧‍👦 **Più figli** e **più account**: un dispositivo per ogni bambino
- ⏱️ Aggiornamento **ogni 30 secondi** negli orari del nido (7–19, lun–ven), ogni minuto il resto del tempo

| Tessere sulla dashboard | Scheda completa sul telefono |
|---|---|
| ![tessere](docs/images/tessere.png) | ![telefono](docs/images/telefono.png) |

**La scheda completa / the full view**

![scheda completa](docs/images/scheda_completa.png)

**Il pannello "Asilo" nella barra laterale**

![pannello](docs/images/pannello.png)

> Le immagini usano **dati di prova** (bambino "Leo", "Nido Arcobaleno"): nessun dato reale.

### Installazione
**Con HACS (consigliato)**
1. Premi il pulsante **Apri in HACS** qui sopra (oppure HACS → ⋮ → *Repository personalizzati* → `https://github.com/Gapman1980/ha-easy-family`, categoria **Integrazione**).
2. Scarica **Easy Family** e **riavvia** Home Assistant.

**A mano**
Copia la cartella `custom_components/easy_family` dentro `/config/custom_components/` e riavvia Home Assistant.

### Configurazione
1. Premi **Aggiungi l'integrazione** qui sopra (oppure Impostazioni → Dispositivi e servizi → **Aggiungi integrazione** → *Easy Family*).
2. Inserisci:
   - **Codice struttura**: quello che scrivi su `signin.easy.school`, oppure la prima parte dell'indirizzo della scuola (`miascuola` per `miascuola.easy.school`);
   - **Email / utente** e **password**: le stesse dell'app Easy Family.
3. Fatto: per ogni bambino collegato all'account nasce un dispositivo **"Asilo <nome>"** con tutte le entità, e compare la voce **Asilo** nella barra laterale.

La password resta solo nella configurazione di Home Assistant e viene mandata solo a `api.easy.school`. Se cambia, Home Assistant chiede di accedere di nuovo.

### La card
La card si carica **da sola** con l'integrazione.
- Dashboard → ✏️ Modifica → **Aggiungi card** → cerca **Easy Family - Asilo**: il bambino è già scelto.
- **Tessera piccola** (predefinita): stato animato con le novità che scorrono, tocco = scheda completa a tutto schermo (si chiude con la ✕ o con *indietro*).
- **Scheda completa**: tutta la giornata dentro la dashboard.

```yaml
type: custom:easy-family-card
device_id: 0123456789abcdef   # facoltativo: senza, prende il primo bambino
modo: mini                     # mini | completa
nome: Leo                      # facoltativo: nome da mostrare
demo: false                    # true = dati di prova, per vederla senza account
```

Nella scheda completa: tocca un riquadro in alto per saltare alla sezione, tocca un messaggio o un'attività lunga per leggerla tutta, tocca una foto o un video per aprirlo. *Aggiorna adesso* legge subito tutto da Easy. I messaggi aperti dalla card risultano letti su quel dispositivo (non cambia niente sull'app Easy).

### Entità (per ogni bambino)
| Entità | Cosa contiene |
|---|---|
| `sensor.asilo_<nome>_stato` | `all_asilo`, `uscito`, `assente`, `non_entrato`, `weekend` + sezione, educatrice, foto profilo |
| `binary_sensor.asilo_<nome>_all_asilo` | acceso quando il bambino è al nido |
| `sensor.asilo_<nome>_entrata` / `_uscita` | orario di oggi |
| `sensor.asilo_<nome>_diario_di_oggi` | numero di voci; attributi `voci` (linea del tempo) e `riassunto` |
| `sensor.asilo_<nome>_ultimo_evento` | ultima voce del diario, es. `12:45 Nanna` |
| `sensor.asilo_<nome>_pranzo` / `_merende` | quanto ha mangiato, piatto per piatto |
| `sensor.asilo_<nome>_nanna` | minuti di nanna (con orari) |
| `sensor.asilo_<nome>_cambi` | cambi, cacche, pipì |
| `sensor.asilo_<nome>_attivita` | attività di oggi con il testo delle educatrici |
| `sensor.asilo_<nome>_storico_diario` | riassunto degli ultimi 14 giorni |
| `sensor.asilo_<nome>_presenze_del_mese` | giorni di presenza del mese |
| `sensor.asilo_<nome>_messaggi_non_letti` / `_ultimo_messaggio` | messaggi dall'asilo |
| `sensor.asilo_<nome>_foto` / `_video` | ultime foto e video |
| `sensor.asilo_<nome>_menu_di_oggi` | menu di oggi e del mese |
| `sensor.asilo_<nome>_prossimo_evento` | eventi e chiusure |
| `sensor.asilo_<nome>_fatture` / `_documenti` / `_richieste` | dati amministrativi |
| `sensor.asilo_<nome>_ultimo_aggiornamento` | quando è stato letto Easy l'ultima volta |
| `event.asilo_<nome>_novita` | tipi `diario`, `messaggio`, `foto`, `video`, `evento` |
| `button.asilo_<nome>_aggiorna_da_easy` | legge subito tutto |

Servizio: **`easy_family.aggiorna`** (legge subito tutte le sezioni di tutti gli account).

### Automazioni
Esempi pronti in [`examples/automazioni.yaml`](examples/automazioni.yaml): **entrata** e **uscita** con riepilogo della giornata, **nuovo messaggio**, **nuove foto**, **ogni voce del diario**. Basta cambiare `leo` con il nome del bambino e `notify.mobile_app_telefono` con il proprio telefono.

```yaml
triggers:
  - trigger: state
    entity_id: event.asilo_leo_novita
conditions:
  - condition: template
    value_template: "{{ trigger.to_state.attributes.event_type == 'messaggio' }}"
actions:
  - action: notify.mobile_app_telefono
    data:
      title: "✉️ Messaggio dall'asilo"
      message: "{{ trigger.to_state.attributes.titolo }}"
```

### Domande frequenti
- **Non trovo il codice struttura.** Apri il sito della scuola dal browser: è la parte prima di `.easy.school` nell'indirizzo.
- **Lo stato resta "Non ancora entrato".** L'integrazione mostra quello che l'educatrice ha segnato su Easy: finché non lo segna, risulta non entrato.
- **Foto e video.** Sono quelli che la scuola pubblica su Easy e vengono aperti direttamente dai server di Easy.School. Attenzione a chi può vedere le tue dashboard.
- **Ho due figli in due scuole diverse.** Aggiungi l'integrazione due volte, una per account o struttura.
- **Non voglio il pannello "Asilo".** Impostazioni → Dispositivi e servizi → Easy Family → ⚙️ **Opzioni** → togli la spunta.

### Come funziona / limiti
- Legge gli stessi dati dell'app Easy Family usando il tuo account. Serve internet.
- Nessuna notifica push da Easy: i dati vengono letti a intervalli (30 s negli orari del nido).
- Progetto **non ufficiale**, non affiliato a iRoma S.r.l. / Easy.School. Se Easy cambia il suo sistema, l'integrazione può smettere di funzionare finché non viene aggiornata. Uso a proprio rischio.

### Problemi o idee?
Apri una [issue](https://github.com/Gapman1980/ha-easy-family/issues/new/choose) (moduli in italiano/inglese). Allega il registro (Impostazioni → Sistema → Registri, filtra `easy_family`): password e token non vi vengono mai scritti. **Non pubblicare mai** nomi, foto o dati dei bambini.

---

## English

### Features
- 🏫 **Check-in / check-out** as soon as the teacher records them, plus an *At nursery* presence sensor
- 📒 **Today's diary** as a timeline: snacks, **lunch dish by dish** (how much was eaten), **nap** times, **diaper changes**, **activities** with the teachers' notes
- ✉️ **Messages** from the school (unread, urgent, attachments)
- 📸 **Photos and videos** posted by the teachers
- 📅 **Monthly attendance**, last days **history**, **events and closures**, **menu**, **invoices and documents**
- 🔔 *Novità* **event entity** for automations (new diary entry, message, photo, video, event)
- 🧸 **Ready-made card, loaded automatically**: no resources to add, no other cards to install
- 📱 **"Asilo" sidebar panel** with the full day (can be turned off in the options)
- 👨‍👩‍👧‍👦 **Several children** and **several accounts**: one device per child
- ⏱️ Updates **every 30 seconds** during nursery hours (7–19, Mon–Fri), every minute otherwise

### Installation
1. Click **Open in HACS** above (or HACS → ⋮ → *Custom repositories* → `https://github.com/Gapman1980/ha-easy-family`, type **Integration**), download **Easy Family** and **restart** Home Assistant.
2. Click **Add integration** above and enter the **school code** (the part before `.easy.school`), your Easy Family **email** and **password**.
3. Each child gets an **"Asilo <name>"** device and the **Asilo** panel appears in the sidebar. Add the card from the card picker: **Easy Family - Asilo** (`type: custom:easy-family-card`, options `device_id`, `modo: mini | completa`, `nome`, `demo`).

Entities, service `easy_family.aggiorna` and automation examples are described in the Italian section above and in [`examples/automazioni.yaml`](examples/automazioni.yaml). The user interface of the card is in Italian, as is the Easy Family app.

**Unofficial project**, not affiliated with iRoma S.r.l. / Easy.School. Your password is stored only in Home Assistant and sent only to `api.easy.school`. Use at your own risk.

---
MIT License · © 2026 Gapman1980
