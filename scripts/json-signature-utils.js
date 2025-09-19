import stringify from 'canonical-json';
import crypto from 'node:crypto';

/**
 * Sign a JSON object using a private key
 * @param {string | object} json - JSON string or object to sign
 * @param {string} privateKeyPem - Private key in PEM format
 * @param {object} options - Options for when signing the JSON content
 * @param {string[]} options.ignoredProperties - Top level properties to ignore when signing
 * @returns {string} Signature
 */
export function sign(json, privateKeyPem, options = {}) {
    try {
        json = (typeof json === 'object') ? { ...json } : JSON.parse(json);
        if(options.ignoredProperties && Array.isArray(options.ignoredProperties)) {
            options.ignoredProperties.forEach(property => delete json[property]);
        }
        const canonicalJson = stringify(json);
        const dataBuffer = new TextEncoder().encode(canonicalJson);

        const sign = crypto.createSign('SHA256');
        sign.update(dataBuffer);
        sign.end();

        const signature = sign.sign(privateKeyPem, 'base64');

        return signature;
    } catch (error) {
        console.error('Error signing data:', error.message);
        throw error;
    }
}

/**
 * Verify a JSON object using a public key
 * @param {string | object} json - JSON string or object to verify
 * @param {string} signature - Signature to verify
 * @param {string} publicKeyPem - Public key in PEM format
 * @param {object} options - Options for when verifying the JSON content
 * @param {string[]} options.ignoredProperties - Top level properties to ignore when verifying signature
 * @returns {boolean} True if the signature is valid, false otherwise
 */
export function verify(json, signature, publicKeyPem, options = {}) {
    try {
        json = (typeof json === 'object') ? { ...json } : JSON.parse(json);
        if(options.ignoredProperties && Array.isArray(options.ignoredProperties)) {
            options.ignoredProperties.forEach(property => delete json[property]);
        }
        const canonicalJson = stringify(json);
        const dataBuffer = new TextEncoder().encode(canonicalJson);

        const verify = crypto.createVerify('SHA256');
        verify.update(dataBuffer);
        verify.end();

        return verify.verify(publicKeyPem, signature, 'base64');
    } catch (error) {
        console.error('Error verifying data:', error.message);
        throw error;
    }
}