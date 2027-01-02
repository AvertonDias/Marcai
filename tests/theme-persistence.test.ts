import assert from 'node:assert';
import { resolveInitialTheme, THEME_STORAGE_KEY } from '../src/context/ThemeContext';

// Escolha salva manda, nos dois sentidos (fechar/abrir)
assert.equal(resolveInitialTheme('light', true), 'light');
assert.equal(resolveInitialTheme('dark', false), 'dark');
// Sem escolha salva, segue o sistema
assert.equal(resolveInitialTheme(null, true), 'dark');
assert.equal(resolveInitialTheme(null, false), 'light');
// Valor invalido nao quebra: segue o sistema
assert.equal(resolveInitialTheme('azul', false), 'light');
assert.equal(THEME_STORAGE_KEY, 'marcat_theme');
console.log('theme-persistence: ok');
