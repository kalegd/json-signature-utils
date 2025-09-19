import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sign, verify } from '../scripts/json-signature-utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('sign and verify', async () => {
    const json = {
        name: 'John Doe',
        age: 30,
    };
    const privateKeyPem = fs.readFileSync(path.join(__dirname, 'private_key.pem'), 'utf8');
    const publicKeyPem = fs.readFileSync(path.join(__dirname, 'public_key.pem'), 'utf8');
    const signature = await sign(json, privateKeyPem);
    const isValid = await verify(json, signature, publicKeyPem);
    assert(isValid);
});

test('sign and verify with ignore properties', async () => {
    const json = {
        name: 'John Doe',
        age: 30,
        signature: '1234567890',
    };
    const privateKeyPem = fs.readFileSync(path.join(__dirname, 'private_key.pem'), 'utf8');
    const publicKeyPem = fs.readFileSync(path.join(__dirname, 'public_key.pem'), 'utf8');
    const signature = await sign(json, privateKeyPem, { ignoredProperties: ['signature'] });
    json.signature = signature;
    const isValid = await verify(json, signature, publicKeyPem, { ignoredProperties: ['signature'] });
    assert(isValid);
});