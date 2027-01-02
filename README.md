<p align="center">
  <img src="assets/logo.svg" alt="Ni una falta: dictats i ortografia en català" width="100%">
</p>

<p align="center">
  <b>Aplicació web per practicar l'ortografia catalana mitjançant dictats i exercicis graduats.</b><br>
  No requereix compte ni claus d'API. El progrés es desa al navegador.
</p>

## Descripció

**Ni una falta** és una aplicació web estàtica, feta amb HTML, CSS i JavaScript, que organitza l'aprenentatge de l'ortografia en nivells progressius.

El disseny segueix l'estètica d'un quadern corregit: paper crema, títols amb serif i el vermell del logotip com a tinta de correcció. Funciona igual a l'ordinador i al mòbil.

<p align="center">
  <img src="assets/captura-portada.png" alt="Portada de Ni una falta: benvinguda, progrés i mapa de nivells" width="100%">
</p>

## Funcionalitats

| Funcionalitat | Descripció |
|---|---|
| **Dictats amb veu** | Reproducció del text amb opcions de pausa, repetició i velocitat, i correcció paraula per paraula. |
| **Exercicis** | Quatre tipus: omplir buits, triar la forma correcta, detectar errors i posar accents i apòstrofs. |
| **Progressió per nivells** | Cal un 80 % d'encerts per desbloquejar el nivell següent. |
| **Quadern d'errors** | Registra les regles fallades i les prioritza quan toca repassar-les. |

## Instal·lació i execució

L'aplicació carrega mòduls JavaScript i fitxers JSON, per tant cal servir-la per HTTP. **No obris `index.html` directament.**

```bash
git clone https://github.com/Yas-426/dictats-v2.git
cd dictats-v2
```

Després, tria una opció:

- **Visual Studio Code:** obre la carpeta i inicia **Live Server** des de `index.html`.
- **Python:** executa `python3 -m http.server 8000` i obre <http://localhost:8000>.

## Ús

1. Tria un nivell al mapa. Cada sessió té **un dictat i 30 exercicis**: primer els de les regles que has fallat i et toca repassar, i la resta a l'atzar.
2. Respon i prem **Comprova la resposta**: veuràs la regla que s'hi aplica.
3. En acabar, si arribes al **80 %**, s'obre el nivell següent.

## Nivells

| Nivell | Tema | Estat |
|:---:|---|:---:|
| 1 | Els primers passos: b/v, g/j, h, essa sorda i sonora, accents i apostrofació | Disponible |
| 2 | Sons que es confonen: x/ix/tx, ny, l·l, dièresi, *per què*/*perquè*, *hi*/*ho* | Disponible |
| 3 | Finals que enganyen: *-ig* final, *tj/tg/tll*, *qu* i *gu* davant e/i, *r/rr* i consonants finals | Disponible |
| 4–10 | Apareixen al mapa, però encara no tenen activitats (`available` no marcat) | En preparació |

## Estructura del projecte

```text
index.html              pàgina principal
css/style.css           estils
js/app.js               nivells, exercicis i correcció
js/home.js              dades de la portada i del quadern d'errors
js/session.js           tria dels exercicis de cada sessió
js/dictation.js         comparació i puntuació dels dictats
js/pdf.js               comparació amb el text d'un PDF
js/voice.js             reproducció de la veu
js/fragments.js         divisió dels dictats en fragments (compartida amb el generador)
js/storage.js           progrés desat a localStorage
data/                   continguts dels nivells (JSON)
assets/audio/           àudios dels dictats
tools/genera-audios.js  generador d'àudios
tools/valida-dades.js   validador dels continguts
tests/                  proves (npm test)
```

## Afegir contingut

Els continguts són a `data/nivell-N.json`, un fitxer per nivell. Un nivell complet necessita **almenys 15 dictats i 40 exercicis** (cada sessió n'agafa 30), amb els quatre tipus representats. Cada exercici té un `id` únic dins del nivell, un `type`, un `prompt` i una explicació (`rule`).

| `type` | Camps específics |
|---|---|
| `gap` | `answer`: les lletres o la paraula que falten |
| `choice` | `answer` i la llista `options` |
| `detect` | `prompt` amb cada paraula clicable entre `**dobles asteriscos**`, i la llista `errors` (buida si tot és correcte) |
| `accents` | `answer`: la frase completa corregida |

Cada dictat té `id`, `text`, `author`, `license` i `audio`. Per incorporar un nivell nou, crea `data/nivell-N.json` (amb `"level": N`) i posa `"available": true` al nivell corresponent de `data/nivells.json`. No cal tocar `js/app.js`: l'aplicació carrega sola tots els nivells marcats com a disponibles i els valida en arrencar.

## Comprovar els continguts

Després d'editar un JSON, executa `node tools/valida-dades.js` (o `npm run validate`) per detectar errors abans d'obrir l'aplicació: exercicis sense buit, respostes fora de les opcions, àudios que falten, identificadors repetits... Amb `npm test` (o `node --test`) s'executen també les proves.

## Veu i àudios

Si el navegador té una veu catalana, l'aplicació la fa servir. Si no, reprodueix els àudios inclosos, generats amb **Piper** i la veu `ca_ES-upc_ona-medium`.

Per regenerar-los:

1. Instal·la Piper (`pip install piper-tts`) i ffmpeg: Piper escriu WAV i el generador el converteix a MP3.
2. Descarrega els fitxers `.onnx` i `.onnx.json` de la veu des de `rhasspy/piper-voices`, a Hugging Face.
3. Executa:

```bash
PIPER_VOICE=/ruta/ca_ES-upc_ona-medium.onnx node tools/genera-audios.js
```

Per defecte només es generen els àudios que falten; afegeix `--force` per refer-los tots o `--nivell N` per limitar-ho a un nivell. Si `piper` no és al `PATH`, indica'n la ruta amb `PIPER_BIN`. La generació es fa al teu ordinador.

## Crèdits i llicències

- **Textos dels dictats:** originals, amb llicència CC0 1.0.
- **Àudios:** la veu s'ha entrenat amb el corpus [UPC FestCat](https://collectivat.cat/asr#upc-festcat-tts-corpora). Els fitxers es distribueixen amb llicència [CC BY-SA 3.0 ES](https://creativecommons.org/licenses/by-sa/3.0/es/) i la mateixa atribució.

## Pràctica amb PDFs

La secció **Pràctica amb PDF** permet pujar un PDF amb text seleccionable, llegir-lo amb la veu catalana del navegador i practicar-lo amb un temporitzador. El PDF no s'envia a cap servidor: el text s'extreu al navegador mitjançant PDF.js (carregat des de cdnjs). La lectura en veu alta la fa la veu del navegador; si és una veu en línia (les «Online» d'Edge, per exemple), el text que llegeix passa pel servei de veu del navegador. Cal tenir accés al CDN per carregar la biblioteca.

El reconeixement oral utilitza l'API de reconeixement de veu del navegador i només està disponible als navegadors compatibles, normalment Chrome o Edge. Cal concedir permís al micròfon i mantenir la pàgina oberta amb HTTPS o en localhost. També es pot escriure o corregir manualment el text abans de comparar-lo amb el PDF.
