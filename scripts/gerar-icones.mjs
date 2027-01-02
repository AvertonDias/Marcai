// Gera os ícones binários (PNG/ICO/JPG) a partir de scripts/icones-base64.json.
// Motivo: o envio de arquivos pelo conector é texto UTF-8 e corrompe binário;
// guardar em base64 (texto) e decodificar no build mantém os ícones íntegros.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const dados = JSON.parse(readFileSync(new URL('./icones-base64.json', import.meta.url), 'utf8'));
for (const [caminho, b64] of Object.entries(dados)) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, Buffer.from(b64, 'base64'));
}
console.log('Ícones gerados:', Object.keys(dados).join(', '));
