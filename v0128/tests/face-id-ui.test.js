'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const features = fs.readFileSync(path.join(root, 'features.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

test('Face ID unlock remains attached to the lock screen', () => {
  const setup = app.match(/function addFaceUI\(\)\{([^}]+)\}/)?.[1] || '';
  assert.match(setup, /\$\('gate'\)\.append\(b\)/);
  assert.match(setup, /b\.id='faceUnlock'/);
  assert.doesNotMatch(setup, /faceEnable|faceEnable\.|#app/);
  assert.match(app, /function updateFaceButton\(\)\{const b=\$\('faceUnlock'\);if\(b\)b\.hidden=!localStorage\.getItem\(FACE_STORE\)\}/);
});

test('Face ID setup is rendered in Security & Cloud, not hidden by CSS', () => {
  const settings = features.slice(features.indexOf('function v128CloudSettings'), features.indexOf('async function v128AddDiaryPhoto'));
  assert.match(settings, /btn\('Face ID \/ Passkey einrichten',\s*\(\) => faceEnable\(\)/);
  assert.doesNotMatch(features, /#app\s*>\s*#faceEnable/);
  assert.doesNotMatch(css, /#app\s*>\s*#faceEnable/);
  assert.doesNotMatch(css, /#faceUnlock[^{}]*\{\s*display\s*:\s*none/);
});
