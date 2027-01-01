// Token do servidor WhatsApp (MARCAI_WHATSAPP_SERVER_TOKEN no servidor).
// Fica só no aparelho do dono (localStorage), nunca no código nem no
// documento público do salão. Sem token, o servidor recusa as rotas
// /api/whatsapp/send|status|qr|pair-code|logout.
const KEY = 'marcai_whatsapp_server_token';

export function getStoredServerToken(): string {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function storeServerToken(token: string) {
  try {
    if (token.trim()) localStorage.setItem(KEY, token.trim());
    else localStorage.removeItem(KEY);
  } catch {
    // aparelho sem armazenamento: segue sem token salvo
  }
}

export function serverTokenHeaders(): Record<string, string> {
  const token = getStoredServerToken();
  return token ? { 'x-marcai-server-token': token } : {};
}
