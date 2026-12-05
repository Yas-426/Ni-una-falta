# Ni una falta

Aplicació web estàtica per practicar l'ortografia catalana. No necessita compte, servidor d'aplicació ni claus d'API: el progrés es desa al navegador.

## Com executar-la

1. Obre aquesta carpeta amb Visual Studio Code.
2. Inicia **Live Server** des de `index.html`.
3. Practica amb el nivell disponible. El nivell 2 es desbloqueja en superar el nivell 1 amb un 80 % d'encerts.

Cal servir els fitxers per HTTP perquè l'aplicació importa mòduls JavaScript i llegeix els continguts JSON. No obris `index.html` directament com a fitxer local.

## Afegir contingut

Els continguts són a `data/nivell-1.json` i `data/nivell-2.json`. Cada nivell complet ha de contenir almenys quinze dictats originals i quaranta exercicis repartits entre `gap`, `choice`, `detect` i `accents`. Tots els textos incorporen autor i llicència; els actuals són originals i es publiquen amb CC0 1.0.

Cada exercici necessita un identificador únic dins del nivell, un tipus, un enunciat i una explicació breu de la regla. Els camps específics són:

- `gap`: `answer`, amb la paraula o expressió que falta.
- `choice`: `answer` i una llista `options`.
- `detect`: `text`, una llista `errors` amb les paraules que cal marcar, i `rule`.
- `accents`: `answer`, amb la frase completa corregida.

Per incorporar un nivell nou, afegeix-ne les dades a `data/nivell-N.json` i connecta'l al carregador de `js/app.js`. Les metadades i la progressió de deu nivells són a `data/nivells.json`. En aquesta primera versió només hi ha contingut complet per als nivells 1 i 2; els nivells 3–10 apareixen al mapa, però encara no tenen activitats.

## Veu i dades

Els dictats dels nivells 1 i 2 inclouen fragments d'àudio en català generats localment amb Piper i la veu catalana `ca_ES-upc_ona-medium`. Si el navegador ja té una veu catalana disponible, l'aplicació la prioritza; altrament, reprodueix l'àudio inclòs. La velocitat inicial és més pausada i es pot ajustar; també es pot pausar, reprendre o repetir l'últim fragment. A Windows, es pot provar d'afegir una veu des de **Configuració > Hora i idioma > Idioma i regió > Català > Opcions d'idioma** (si el sistema n'ofereix una) i reiniciar el navegador.

Els fitxers es desen a `assets/audio/nivell-1/` i `assets/audio/nivell-2/`; cada dictat n'indica les rutes al camp `audio`. Per regenerar-los o afegir-ne per a textos nous, cal instal·lar Piper (`pip install piper-tts`), descarregar la veu `ca_ES-upc_ona-medium` (fitxers `.onnx` i `.onnx.json`, a `rhasspy/piper-voices` de Hugging Face) i executar `tools/genera-audios.js` amb les variables `PIPER_VOICE` (ruta al fitxer `.onnx`) i, si `piper` no és al `PATH`, `PIPER_BIN`. La generació no envia els textos a cap servei.

La veu s'ha entrenat amb el corpus UPC FestCat ([collectivat.cat/asr](https://collectivat.cat/asr#upc-festcat-tts-corpora)), amb llicència [CC BY-SA 3.0 ES](https://creativecommons.org/licenses/by-sa/3.0/es/). Els fitxers d'àudio es distribueixen amb aquesta mateixa llicència i atribució.

La capa de reproducció és a `js/voice.js`. El progrés, la ratxa i el quadern d'errors es desen a `localStorage`.
