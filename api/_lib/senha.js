import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (texto) => createHash('sha256').update(String(texto), 'utf8').digest();

export function senhaConfere(recebida, esperada) {
  if (typeof esperada !== 'string' || esperada.length === 0) return false;
  if (typeof recebida !== 'string') return false;
  return timingSafeEqual(digest(recebida), digest(esperada));
}

export function bearerDe(request) {
  const header = request.headers.get('authorization') || '';
  const m = /^Bearer ([^\s].*)$/.exec(header);
  return m ? m[1] : null;
}
