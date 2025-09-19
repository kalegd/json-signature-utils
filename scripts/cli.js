#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sign, verify } from './json-signature-utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function printUsage() {
    console.log(`
Usage:
  json-signature-utils <command> [options]

Commands:
  sign     Sign a JSON file with a private key
  verify   Verify a signed JSON file with a public key

Examples:
  json-signature-utils sign --input data.json --key private.pem --output signed.json
  json-signature-utils verify --input signed.json --key public.pem
`);
}

async function main() {
    const args = process.argv.slice(2);
    const command = args[0];

    const getArg = (name) => {
        const index = args.indexOf(name);
        return index !== -1 ? args[index + 1] : null;
    };

    if (!command || !['sign', 'verify'].includes(command)) {
        printUsage();
        process.exit(1);
    }

    const inputPath = getArg('--input');
    const keyPath = getArg('--key');
    const outputPath = getArg('--output');

    if (!inputPath || !keyPath) {
        console.error('Missing required arguments.');
        printUsage();
        process.exit(1);
    }

    const json = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
    const key = fs.readFileSync(keyPath, 'utf-8');

    if (command === 'sign') {
        const signature = await sign(json, key, { ignoredProperties: ['signature'] });
        const output = { ...json, signature };
        if (outputPath) {
            fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
            console.log(`Signed JSON written to ${outputPath}`);
        } else {
            console.log(JSON.stringify(output, null, 2));
        }
    } else if (command === 'verify') {
        if (!json.signature) {
            console.error('No "signature" field found in input JSON.');
            process.exit(1);
        }
        const { signature, ...rest } = json;
        const isValid = await verify(rest, signature, key, { ignoredProperties: ['signature'] });
        console.log(`${isValid ? '✅' : '❌'} Signature is ${isValid ? 'VALID' : 'INVALID'}`);
        process.exit(isValid ? 0 : 1);
    }
}

main();