import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('all declared themes have CSS palettes, swatches and system bar contrast rules', async () => {
 const jsx = await readFile('src/themes.jsx', 'utf8');
 const css = await readFile('src/themes.css', 'utf8');
 const platform = await readFile('src/platform.js', 'utf8');
 const expectedModern = ['light', 'night', 'cockpit', 'studio', 'carbon'];
 const expectedDark = ['night', 'cockpit', 'carbon'];

 for (const id of ['classic', ...expectedModern]) {
  assert.match(jsx, new RegExp(`id:'${id}'`), `theme ${id} should be declared in THEMES`);
 }
 for (const id of expectedModern) {
  assert.match(css, new RegExp(`:root\\[data-theme=${id}\\]`), `CSS palette missing for ${id}`);
  assert.match(css, new RegExp(`\\.theme-option\\.${id} \\.theme-swatch`), `swatch missing for ${id}`);
 }
 for (const id of expectedDark) {
  assert.match(platform, new RegExp(`'${id}'`), `dark theme ${id} should configure dark Android system bar`);
 }
});
