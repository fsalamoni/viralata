/**
 * PIX "copia e cola" estático (BR Code, padrão EMV do BCB). Portado de
 * fsalamoni/pickleball (tournament/domain/payment.js), mais a normalização da
 * chave: o banco só reconhece a chave no formato do DICT, e as ONGs digitam
 * CPF com pontos e telefone com parênteses.
 */
import { isValidCpf } from './cpfUtils';
import { isValidCnpj, cleanCnpj } from './cnpjUtils';

const emv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

/** CRC16-CCITT (0x1021, inicial 0xFFFF), exigido pelo BR Code. */
export function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const plain = (value, max) => String(value ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^A-Za-z0-9 .,-]/g, ' ').replace(/\s+/g, ' ')
  .trim().slice(0, max).trim();

/**
 * Chave no formato do DICT, ou null quando não dá para ter certeza do tipo.
 * Na dúvida não há QR: a pessoa segue copiando a chave, como hoje.
 */
export function normalizePixKey(value) {
  const raw = String(value || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return raw.length <= 77 ? raw.toLowerCase() : null;
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(raw)) return raw.toLowerCase();
  if (isValidCnpj(raw)) return cleanCnpj(raw);
  if (!/^[+\d\s().-]+$/.test(raw)) return null;

  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return /^55\d{10,11}$/.test(digits) ? `+${digits}` : null;
  const looksCpf = digits.length === 11 && isValidCpf(digits);
  const looksPhone = /^[1-9]\d(9\d{8}|[2-5]\d{7})$/.test(digits);
  if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(raw)) return looksCpf ? digits : null;
  if (looksCpf && looksPhone && !raw.includes('(')) return null; // 11 dígitos que servem para os dois
  if (looksPhone) return `+55${digits}`;
  if (looksCpf) return digits;
  return /^55[1-9]\d9\d{8}$/.test(digits) ? `+${digits}` : null;
}

/** Payload do PIX, ou null quando a chave não é reconhecida com segurança. */
export function buildPixPayload({ key, name, city, amountCents } = {}) {
  const pixKey = normalizePixKey(key);
  if (!pixKey) return null;
  const cents = Math.round(Number(amountCents) || 0);
  const payload = emv('00', '01')
    + emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', pixKey))
    + emv('52', '0000')
    + emv('53', '986')
    + (cents > 0 ? emv('54', (cents / 100).toFixed(2)) : '')
    + emv('58', 'BR')
    + emv('59', plain(name, 25) || 'RECEBEDOR')
    + emv('60', plain(city, 15) || 'BRASIL')
    + emv('62', emv('05', '***'))
    + '6304';
  return payload + crc16(payload);
}
