const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const executable = process.env.PIPER_BIN || "piper";
const voice = process.env.PIPER_VOICE;
if (!voice) throw new Error("Cal definir PIPER_VOICE amb la ruta al model .onnx de la veu.");

function splitIntoFragments(text) {
  return text.match(/[^.!?;,:]+[.!?;,:]?/g)?.map(part => part.trim()).filter(Boolean) ?? [text];
}

function serializeLevel(data) {
  return `{
  "level": ${JSON.stringify(data.level)},
  "title": ${JSON.stringify(data.title)},
  "focus": ${JSON.stringify(data.focus)},
  "texts": [
${data.texts.map(text => `    ${JSON.stringify(text)}`).join(",\n")}
  ],
  "exercises": [
${data.exercises.map(exercise => `    ${JSON.stringify(exercise)}`).join(",\n")}
  ]
}
`;
}

for (const level of [1, 2]) {
  const dataPath = path.join(root, "data", `nivell-${level}.json`);
  const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  const audioDirectory = path.join(root, "assets", "audio", `nivell-${level}`);
  fs.mkdirSync(audioDirectory, { recursive: true });

  for (const text of data.texts) {
    const fragments = splitIntoFragments(text.text);
    text.audio = fragments.map((fragment, index) => {
      const filename = `${text.id}-${String(index + 1).padStart(2, "0")}.wav`;
      const outputPath = path.join(audioDirectory, filename);
      const result = spawnSync(executable, ["-m", voice, "-f", outputPath, "--", fragment], {
        cwd: root,
        encoding: "utf8"
      });

      if (result.error || result.status !== 0) {
        const detail = result.error?.message || result.stderr || `codi ${result.status}`;
        throw new Error(`No s'ha pogut generar ${outputPath}: ${detail}`);
      }

      return path.posix.join("assets", "audio", `nivell-${level}`, filename);
    });
  }

  fs.writeFileSync(dataPath, serializeLevel(data), "utf8");
  console.log(`Nivell ${level}: ${data.texts.length} dictats generats.`);
}
