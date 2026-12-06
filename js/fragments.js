// Divideix un dictat en fragments curts, que es llegeixen amb una pausa entre
// cadascun. El navegador (voice.js) i el generador d'àudios (tools/) han de
// fer servir exactament aquesta funció: si divergeixen, els fitxers d'àudio
// deixen de correspondre's amb els fragments que l'aplicació espera.
export function splitIntoFragments(text) {
  return text.match(/[^.!?;,:]+[.!?;,:]?/g)?.map(part => part.trim()).filter(Boolean) ?? [text];
}
