const crypto = require('crypto');

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPCOES = { N: 16384, r: 8, p: 1 };

/**
 * Gera o hash da senha no formato "scrypt$<sal>$<hash>".
 * O sal é aleatório por senha, então a mesma senha gera hashes diferentes.
 */
function gerarHashSenha(senha) {
  if (typeof senha !== 'string' || senha === '') {
    throw new Error('Senha inválida.');
  }
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(senha, sal, SCRYPT_KEYLEN, SCRYPT_OPCOES);
  return `scrypt$${sal.toString('hex')}$${hash.toString('hex')}`;
}

/**
 * Confere uma senha contra um hash gerado por gerarHashSenha, em tempo constante.
 */
function verificarSenha(senha, hash) {
  if (typeof senha !== 'string' || typeof hash !== 'string') return false;
  const partes = hash.split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  if (!/^[0-9a-f]+$/i.test(partes[1]) || !/^[0-9a-f]+$/i.test(partes[2])) return false;
  const sal = Buffer.from(partes[1], 'hex');
  const esperado = Buffer.from(partes[2], 'hex');
  if (sal.length === 0 || esperado.length !== SCRYPT_KEYLEN) return false;
  try {
    const obtido = crypto.scryptSync(senha, sal, SCRYPT_KEYLEN, SCRYPT_OPCOES);
    return crypto.timingSafeEqual(obtido, esperado);
  } catch (err) {
    return false;
  }
}

module.exports = {
  gerarHashSenha,
  verificarSenha
};
