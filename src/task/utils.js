const fetch = require('node-fetch');

function b64(token) {
  return 'Basic ' + Buffer.from(':' + token).toString('base64');
}

function parseMultilineRegex(text) {
  return (text || '')
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean)
    .map(p => new RegExp(p));
}

function matchAny(regexList, value) {
  if (!regexList.length) return false;
  return regexList.some(rx => rx.test(value));
}

async function adoJson(url, headers, method = 'GET', body = undefined) {
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${res.status} ${res.statusText} - ${t}`);
  }
  return res.json();
}

module.exports = { b64, parseMultilineRegex, matchAny, adoJson };