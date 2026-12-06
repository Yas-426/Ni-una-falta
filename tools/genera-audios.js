// Genera els àudios dels dictats amb Piper.
//
//   PIPER_VOICE=/ruta/ca_ES-upc_ona-medium.onnx node tools/genera-audios.js [--force] [--nivell N]
//
// Piper escriu un WAV temporal i ffmpeg el converteix a MP3 mono de 48 kbps
// (uns 7 cops més petit, sense diferència apreciable en una veu parlada).
// Per defecte només genera els fitxers que falten; amb --force els refà tots.
// Amb --nivell N només es treballa aquell nivell. Si piper no és al PATH,
// es pot indicar amb PIPER_BIN.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const executable = process.env.PIPER_BIN || "piper";
const voice = process.env.PIPER_VOICE;
const force = process.argv.includes("--force");
const levelFlag = process.argv.indexOf("--nivell");
const onlyLevel = levelFlag >= 0 ? Number(process.argv[levelFlag + 1]) : null;

if (!voice) throw new Error("Cal definir PIPER_VOICE amb la ruta al model .onnx de la veu.");
if (levelFlag >= 0 && !Number.isInteger(onlyLevel)) throw new Error("Després de --nivell cal indicar-ne el número.");

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8" });
  if (result.error || result.status !== 0) {
    const detail = result.error?.message || result.stderr || `codi ${result.status}`;
    throw new Error(`${command} ha fallat: ${detail}`);
  }
}

function synthesize(fragment, outputPath) {
  const wav = path.join(os.tmpdir(), `dictats-${process.pid}.wav`);
  try {
    run(executable, ["-m", voice, "-f", wav, "--", fragment]);
    run("ffmpeg", ["-v", "error", "-y", "-i", wav, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", outputPath]);
  } finally {
    fs.rmSync(wav, { force: true });
  }
}

// Una línia per text i per exercici, perquè els canvis es vegin bé amb git diff.
// Qualsevol altre camp del fitxer es conserva tal com és.
function serializeLevel(data) {
  const { texts, exercises, ...rest } = data;
  const header = Object.entries(rest).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  const list = (key, items) => `  ${JSON.stringify(key)}: [\n${items.map(item => `    ${JSON.stringify(item)}`).join(",\n")}\n  ]`;
  return `{\n${[...header, list("texts", texts), list("exercises", exercises)].join(",\n")}\n}\n`;
}

function levelNumbers() {
  const found = fs.readdirSync(path.join(root, "data"))
    .map(name => name.match(/^nivell-(\d+)\.json$/))
    .filter(Boolean)
    .map(match => Number(match[1]))
    .sort((a, b) => a - b);
  return onlyLevel === null ? found : found.filter(level => level === onlyLevel);
}

async function main() {
  const { splitIntoFragments } = await import("../js/fragments.js");
  const levels = levelNumbers();
  if (!levels.length) throw new Error("No s'ha trobat cap nivell per processar.");

  for (const level of levels) {
    const dataPath = path.join(root, "data", `nivell-${level}.json`);
    const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
    const audioDirectory = path.join(root, "assets", "audio", `nivell-${level}`);
    fs.mkdirSync(audioDirectory, { recursive: true });
    let generated = 0;
    let reused = 0;

    for (const text of data.texts) {
      text.audio = splitIntoFragments(text.text).map((fragment, index) => {
        const filename = `${text.id}-${String(index + 1).padStart(2, "0")}.mp3`;
        const outputPath = path.join(audioDirectory, filename);
        if (!force && fs.existsSync(outputPath)) {
          reused += 1;
        } else {
          synthesize(fragment, outputPath);
          generated += 1;
        }
        return path.posix.join("assets", "audio", `nivell-${level}`, filename);
      });
    }

    fs.writeFileSync(dataPath, serializeLevel(data), "utf8");
    console.log(`Nivell ${level}: ${data.texts.length} dictats (${generated} àudios nous, ${reused} reutilitzats).`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
