let gap = '';
let indent = '';
let rep;
let cmp;
const escapable = /[\\\"\x00-\x1f\x7f-\x9f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
const meta = { '\b':'\\b', '\t':'\\t', '\n':'\\n', '\f':'\\f', '\r':'\\r', '"':'\\"', '\\':'\\\\' };

function quote(str) {
  escapable.lastIndex = 0;
  return escapable.test(str)
    ? '"' + str.replace(escapable, a => meta[a] || ('\\u' + ('0000' + a.charCodeAt(0).toString(16)).slice(-4))) + '"'
    : '"' + str + '"'
}

function str(key, holder) {
  let value = holder[key];
  if (value && typeof value === 'object' && typeof value.toJSON === 'function') {
    value = value.toJSON(key);
  }
  if (typeof rep === 'function') {
    value = rep.call(holder, key, value);
  }
  switch (typeof value) {
    case 'string': return quote(value)
    case 'number': return isFinite(value) ? String(value) : 'null'
    case 'boolean':
    case 'undefined':
    case 'object':
      if (value === null) return 'null'
      const mind = gap;
      gap += indent;
      const partial = [];
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) partial[i] = str(i, value) || 'null';
      } else {
        const keys = Object.keys(value).sort(cmp);
        for (const k of keys) {
          if (Object.prototype.hasOwnProperty.call(value, k)) {
            const v = str(k, value);
            if (v) partial.push(quote(k) + (gap ? ': ' : ':') + v);
          }
        }
      }
      let v;
      if (Array.isArray(value)) {
        v = partial.length === 0
          ? '[]'
          : gap
            ? '[\n' + gap + partial.join(',\n' + gap) + '\n' + mind + ']'
            : '[' + partial.join(',') + ']';
      } else {
        v = partial.length === 0
          ? '{}'
          : gap
            ? '{\n' + gap + partial.join(',\n' + gap) + '\n' + mind + '}'
            : '{' + partial.join(',') + '}';
      }
      gap = mind;
      return v
    default:
      return String(value)
  }
}

function stringify(value, replacer, space, keyCompare) {
  gap = '';
  indent = '';
  rep = replacer;
  cmp = undefined;
  return str('', { '': value })
}

// Get WebCrypto API - works in both Node.js and browser
const getCrypto = () => {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
        return globalThis.crypto.subtle;
    }
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        return window.crypto.subtle;
    }
    if (typeof global !== 'undefined' && global.crypto && global.crypto.subtle) {
        return global.crypto.subtle;
    }
    throw new Error('WebCrypto API not available in this environment');
};

/**
 * Import a key from PEM format
 * @param {string} keyPem - Key in PEM format
 * @param {boolean} isPrivate - Whether this is a private key (true) or public key (false)
 * @returns {Promise<CryptoKey>} Key as CryptoKey
 */
async function importKey(keyPem, isPrivate) {
    const crypto = getCrypto();
    
    // Determine PEM headers and key format based on key type
    const pemHeader = isPrivate ? '-----BEGIN PRIVATE KEY-----' : '-----BEGIN PUBLIC KEY-----';
    const pemFooter = isPrivate ? '-----END PRIVATE KEY-----' : '-----END PUBLIC KEY-----';
    const keyFormat = isPrivate ? 'pkcs8' : 'spki';
    const keyUsages = isPrivate ? ['sign'] : ['verify'];
    
    // Remove PEM headers and decode base64
    const pemContents = keyPem
        .replace(pemHeader, '')
        .replace(pemFooter, '')
        .replace(/\s/g, '');
    
    // Use Buffer.from for better Node.js compatibility
    const binaryDer = typeof Buffer !== 'undefined' 
        ? new Uint8Array(Buffer.from(pemContents, 'base64'))
        : Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));
    
    return await crypto.importKey(
        keyFormat,
        binaryDer,
        {
            name: 'ECDSA',
            namedCurve: 'P-256'
        },
        false,
        keyUsages
    );
}

/**
 * Sign a JSON object using a private key
 * @param {string | object} json - JSON string or object to sign
 * @param {string} privateKeyPem - Private key in PEM format
 * @param {object} options - Options for when signing the JSON content
 * @param {string[]} options.ignoredProperties - Top level properties to ignore when signing
 * @returns {Promise<string>} Signature
 */
async function sign(json, privateKeyPem, options = {}) {
    try {
        json = (typeof json === 'object') ? { ...json } : JSON.parse(json);
        if(options.ignoredProperties && Array.isArray(options.ignoredProperties)) {
            options.ignoredProperties.forEach(property => delete json[property]);
        }
        const canonicalJson = stringify(json);
        const dataBuffer = new TextEncoder().encode(canonicalJson);

        const crypto = getCrypto();
        const privateKey = await importKey(privateKeyPem, true);
        
        const signature = await crypto.sign({ name: 'ECDSA', hash: 'SHA-256' },
            privateKey, dataBuffer);

        // Convert ArrayBuffer to base64 string
        const signatureArray = new Uint8Array(signature);
        const signatureBase64 = btoa(String.fromCharCode(...signatureArray));

        return signatureBase64;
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
 * @returns {Promise<boolean>} True if the signature is valid, false otherwise
 */
async function verify(json, signature, publicKeyPem, options = {}) {
    try {
        json = (typeof json === 'object') ? { ...json } : JSON.parse(json);
        if(options.ignoredProperties && Array.isArray(options.ignoredProperties)) {
            options.ignoredProperties.forEach(property => delete json[property]);
        }
        const canonicalJson = stringify(json);
        const dataBuffer = new TextEncoder().encode(canonicalJson);

        const crypto = getCrypto();
        const publicKey = await importKey(publicKeyPem, false);
        
        // Convert base64 signature to ArrayBuffer
        const signatureArray = typeof Buffer !== 'undefined' 
            ? new Uint8Array(Buffer.from(signature, 'base64'))
            : Uint8Array.from(atob(signature), c => c.charCodeAt(0));
        
        return await crypto.verify({ name: 'ECDSA', hash: 'SHA-256' },
            publicKey, signatureArray, dataBuffer);
    } catch (error) {
        console.error('Error verifying data:', error.message);
        throw error;
    }
}

export { sign, verify };
