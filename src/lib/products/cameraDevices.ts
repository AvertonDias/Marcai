// Seleção de câmeras do leitor de código de barras.
//
// O dono pediu: nada de câmera selfie/frontal, câmera traseira normal
// e um botão para a lente macro (código pequeno, bem de perto).
// Limitação real: o navegador nem sempre expõe a macro pelo nome —
// em muitos Android ela aparece só como "camera2 2, facing back" ou
// nem aparece como dispositivo separado (o sistema troca sozinho).
// Por isso a classificação é por rótulo quando ele existe e, sem
// rótulo, o botão Macro alterna para outra lente traseira.

export interface CameraDeviceLike {
  deviceId: string;
  label: string;
  // Chrome/Android expõe facingMode nas capabilities do dispositivo.
  facingMode?: string | string[];
  getCapabilities?: () => { facingMode?: string | string[] } | undefined;
}

const FRONT_RE = /facing\s*front|front[\s-]?facing|front\s*camera|camera\s*front|frontal|selfie|face\s?time|\buser\b/i;
const MACRO_RE = /macro|close[-\s]?up|super\s?macro/i;
const ULTRAWIDE_RE = /ultra[-\s]?wide|ultrawide|grande[-\s]?angular|0[.,]5\s?x/i;
const TELE_RE = /tele(photo)?|teleobjetiva|zoom/i;
const MAIN_RE = /back|rear|traseira|environment|main|principal/i;

export const isFrontCamera = (d: CameraDeviceLike): boolean => {
  if (FRONT_RE.test(d.label || '')) return true;
  // Rótulos reais do aparelho do dono: "camera 1, facing front".
  // Sem rótulo claro, capabilities decidem: user = selfie, environment = traseira.
  try {
    const modes = d.facingMode ?? d.getCapabilities?.()?.facingMode;
    const list = Array.isArray(modes) ? modes : modes ? [modes] : [];
    if (list.includes('user') && !list.includes('environment')) return true;
  } catch { /* capabilities indisponíveis: vale o rótulo */ }
  return false;
};
export const isMacroCamera = (d: CameraDeviceLike): boolean => MACRO_RE.test(d.label || '');
export const isUltraWideCamera = (d: CameraDeviceLike): boolean => ULTRAWIDE_RE.test(d.label || '');

/** Só traseiras. Se TODAS forem frontais (ex.: notebook), mantém — não quebrar a leitura. */
export function filterRearCameras<T extends CameraDeviceLike>(devices: T[]): T[] {
  const rear = devices.filter((d) => !isFrontCamera(d));
  return rear.length > 0 ? rear : devices;
}

function rank(d: CameraDeviceLike): number {
  if (isMacroCamera(d)) return 2;
  if (isUltraWideCamera(d)) return 3;
  if (TELE_RE.test(d.label || '')) return 4;
  if (MAIN_RE.test(d.label || '')) return 1;
  return 5;
}

/** Principal primeiro, macro em seguida, resto depois. */
export function sortRearCameras<T extends CameraDeviceLike>(devices: T[]): T[] {
  return [...devices].sort((a, b) => rank(a) - rank(b));
}

export function cameraLabel(d: CameraDeviceLike, index: number): string {
  if (isMacroCamera(d)) return 'Macro';
  if (isUltraWideCamera(d)) return 'Ultra-wide';
  if (TELE_RE.test(d.label || '')) return 'Teleobjetiva';
  if (MAIN_RE.test(d.label || '') || index === 0) return 'Principal';
  return `Traseira ${index + 1}`;
}

/**
 * Candidata a macro: rótulo macro, senão ultra-wide (em muito celular
 * é ela que foca de perto), senão outra traseira qualquer — o
 * navegador pode não dizer qual é a macro.
 */
export function pickMacroCamera<T extends CameraDeviceLike>(rear: T[], currentId: string | null): T | null {
  const others = rear.filter((d) => d.deviceId !== currentId);
  if (others.length === 0) return null;
  return (
    others.find(isMacroCamera) ||
    others.find(isUltraWideCamera) ||
    others[others.length - 1]
  );
}

export function pickMainCamera<T extends CameraDeviceLike>(rear: T[]): T | null {
  if (rear.length === 0) return null;
  return sortRearCameras(rear)[0];
}
