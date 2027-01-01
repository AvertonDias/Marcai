// Convite de profissional com link expirável e de uso único.
//
// Desenho:
// - O dono gera um token aleatório forte (32 bytes) no aparelho dele.
// - No Firestore fica SOMENTE o hash SHA-256 do token, como ID do
//   documento em professional_invites/{hash}. O token puro nunca é
//   gravado no banco, em log ou no repositório.
// - O link leva o token no fragmento (#convite=...), que não vai para
//   o servidor nem para o cabeçalho Referer.
// - O convite vale 7 dias, é de uso único e fica vinculado a
//   salão + profissional + e-mail. Quem valida de verdade são as
//   regras do Firestore (firestore.rules): aceite só com login no
//   e-mail convidado (verificado), dentro do prazo, e o vínculo
//   professional_accounts nasce no mesmo lote que marca o convite
//   como usado — sem isso, nada é concedido.

export const INVITE_TTL_DAYS = 7;

/** Token aleatório de 32 bytes em base64url (43 caracteres). */
export function generateInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Hash SHA-256 (hex, 64 caracteres) — é só isso que vai para o Firestore. */
export async function hashInviteToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function inviteExpiryDate(from: Date = new Date()): Date {
  return new Date(from.getTime() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

/** Link do convite: token só no fragmento, nunca na query. */
export function buildInviteUrl(origin: string, salonId: string, token: string): string {
  return `${origin}/?view=pro-join&salon=${encodeURIComponent(salonId)}#convite=${token}`;
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Extrai o token do fragmento da URL; devolve null se não houver convite válido. */
export function parseInviteTokenFromHash(hash: string): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(raw);
  const token = params.get('convite');
  if (!token || !TOKEN_PATTERN.test(token)) return null;
  return token;
}

export type ProfessionalInviteStatus = 'pending' | 'used' | 'revoked';

export interface ProfessionalInvite {
  salonId: string;
  proId: string;
  email: string;
  status: ProfessionalInviteStatus;
  /** Date já convertida do Timestamp do Firestore. */
  expiresAt: Date;
}
