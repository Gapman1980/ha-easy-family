# Changelog

## 1.0.3 - 2026-12
- Icona dell'integrazione (orsetto) nella pagina Integrazioni di Home Assistant (cartella `brand`).
- Integration icon (teddy bear) shown in the Home Assistant Integrations page (`brand` folder).

## 1.0.2 - 2026-12
- Foto e video: si aprono in un visore dentro la card (X per chiudere, frecce o scorrimento per passare alla successiva, scorri in giù per chiudere). Prima si apriva una pagina nuova e in modalità kiosk non si poteva più tornare alla dashboard.
- Photos and videos: open in a viewer inside the card (X to close, arrows or swipe to move, swipe down to close). Before, a new page opened and in kiosk mode there was no way back.

## 1.0.1 - 2026-12
- Pasti: riconosciuto il voto **Bis** (valore 5 di Easy), con i pallini accesi e il suo colore. Prima risultava senza pallini.
- Menu: i menu settimanali (lun-dom in un'unica riga) ora sono divisi giorno per giorno, con i nomi dei piatti al posto del codice.
- Meals: the **Bis** (second helping, value 5) rating is now recognized.
- Menu: weekly menus are split per day and show dish names instead of raw data.

## 1.0.0 - 2026-12
Prima versione pubblica / First public release.
- Entrata, uscita, diario di oggi (merende, pranzo piatto per piatto, nanna, cambi, attività), messaggi, foto e video, presenze, storico, eventi e chiusure, menu, fatture, documenti.
- Entità evento *Novità* per le automazioni, tasto e servizio `easy_family.aggiorna`.
- Card `custom:easy-family-card` caricata in automatico (tessera piccola o scheda completa, editor visuale, modalità demo).
- Pannello "Asilo" nella barra laterale (si toglie dalle opzioni).
- Aggiornamento ogni 30 secondi negli orari del nido, ogni minuto il resto del tempo.