import React, { useEffect, useRef, useState, useCallback } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import {
  Camera,
  X,
  RefreshCw,
  AlertCircle,
  Keyboard,
  CheckCircle2,
  Zap,
  Sparkles,
  ZoomIn,
  Image as ImageIcon,
  SwitchCamera,
  Layers,
  HelpCircle
} from 'lucide-react';
import { normalizeBarcode } from '../lib/products/barcode';
import { ScanConfirmer } from '../lib/products/scanStability';
import { filterRearCameras, sortRearCameras, cameraLabel, pickMacroCamera, pickMainCamera, isMacroCamera, isUltraWideCamera } from '../lib/products/cameraDevices';

interface BarcodeScannerProps {
  onDetected: (barcode: string, productData?: any) => void;
  onClose: () => void;
}

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onDetected, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const zxingReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [manualCode, setManualCode] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isAiProcessing, setIsAiProcessing] = useState<boolean>(false);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  // Camera Capabilities & Controls
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [torchAvailable, setTorchAvailable] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [zoomAvailable, setZoomAvailable] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(1);
  const [maxZoom, setMaxZoom] = useState<number>(1);
  const [minZoom, setMinZoom] = useState<number>(1);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [showCameraMenu, setShowCameraMenu] = useState<boolean>(false);
  const [macroOn, setMacroOn] = useState<boolean>(false);
  const [trackZoomSupported, setTrackZoomSupported] = useState<boolean>(false);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const [scanMethod, setScanMethod] = useState<'realtime' | 'ai'>('realtime');
  const [aiStatusMessage, setAiStatusMessage] = useState<string | null>(null);
  // Foco + confirmação: não aceita a primeira leitura (código incompleto).
  const confirmerRef = useRef<ScanConfirmer>(new ScanConfirmer());
  const [scanFeedback, setScanFeedback] = useState<string>('Focando…');

  // Stop active camera tracks and clean up resources immediately
  const stopCurrentStream = useCallback(() => {
    // 1. Stop all tracks in activeStreamRef
    if (activeStreamRef.current) {
      try {
        const tracks = activeStreamRef.current.getTracks();
        tracks.forEach((track) => {
          try {
            track.enabled = false;
            track.stop();
          } catch {}
        });
      } catch (e) {
        console.warn('Error stopping active camera tracks:', e);
      }
      activeStreamRef.current = null;
    }

    // 2. Stop all tracks attached directly to the HTML video element
    if (videoRef.current) {
      try {
        if (videoRef.current.srcObject) {
          const stream = videoRef.current.srcObject as MediaStream;
          if (stream && stream.getTracks) {
            stream.getTracks().forEach((t) => {
              try {
                t.enabled = false;
                t.stop();
              } catch {}
            });
          }
        }
        videoRef.current.pause();
        videoRef.current.srcObject = null;
        videoRef.current.removeAttribute('src');
        videoRef.current.load?.();
      } catch (e) {}
    }

    // 3. Stop zxing decode engine
    if (zxingReaderRef.current) {
      try {
        (zxingReaderRef.current as any).reset?.();
      } catch {}
      zxingReaderRef.current = null;
    }

    setMediaStream(null);
    setTorchOn(false);
    setTorchAvailable(false);
  }, []);

  // Safe handler to close and stop hardware camera immediately
  const handleClose = useCallback(() => {
    isMountedRef.current = false;
    stopCurrentStream();
    onClose();
  }, [stopCurrentStream, onClose]);

  // Audio Beep on Detection (using browser Web Audio API)
  const playBeep = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      }
    } catch {
      // Audio not supported or blocked
    }
  };

  // Enumerate available video devices
  const updateDeviceList = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        // Sem selfie/frontal: só lentes traseiras (normal, macro, ultra-wide...).
        setVideoDevices(sortRearCameras(filterRearCameras(videoInputs)));
      }
    } catch (e) {
      console.warn('Could not enumerate devices', e);
    }
  };

  // Start Camera Stream with progressive fallback and robust cleanup
  const startCamera = useCallback(
    async (deviceId?: string) => {
      try {
        setErrorMessage(null);
        setIsProcessing(false);

        // Always release prior hardware lock first
        stopCurrentStream();

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Câmera não suportada neste navegador.');
        }

        // Brief delay to allow the operating system and camera driver to release device locks
        await new Promise((res) => setTimeout(res, 100));

        let stream: MediaStream | null = null;

        const attempts = [
          // Attempt 1: High definition ideally rear/environment
          () =>
            navigator.mediaDevices.getUserMedia({
              video: deviceId
                ? {
                    deviceId: { exact: deviceId },
                    width: { ideal: 1920, min: 1280 },
                    height: { ideal: 1080, min: 720 }
                  }
                : {
                    facingMode: { ideal: 'environment' },
                    width: { ideal: 1920, min: 1280 },
                    height: { ideal: 1080, min: 720 }
                  },
              audio: false
            }),
          // Attempt 2: Standard constraints without strict resolution
          () =>
            navigator.mediaDevices.getUserMedia({
              video: deviceId
                ? { deviceId: { exact: deviceId } }
                : { facingMode: 'environment' },
              audio: false
            }),
          // Attempt 3: Universal fallback
          () =>
            navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false
            })
        ];

        for (const attempt of attempts) {
          try {
            stream = await attempt();
            // If component unmounted while waiting for camera permission, stop immediately
            if (!isMountedRef.current) {
              if (stream) {
                stream.getTracks().forEach((t) => {
                  try {
                    t.enabled = false;
                    t.stop();
                  } catch {}
                });
              }
              return;
            }
            if (stream) break;
          } catch {
            // Try next attempt
          }
        }

        if (!isMountedRef.current) {
          if (stream) {
            stream.getTracks().forEach((t) => {
              try {
                t.enabled = false;
                t.stop();
              } catch {}
            });
          }
          return;
        }

        if (!stream) {
          throw new Error('Não foi possível iniciar a transmissão de vídeo da câmera.');
        }

        confirmerRef.current.reset(Date.now());
        setScanFeedback('Focando…');
        setTimeout(() => { if (isMountedRef.current) setScanFeedback((f) => f.startsWith('Focando') ? 'Aponte para o código ou para a frente do produto' : f); }, 850);
        activeStreamRef.current = stream;
        setMediaStream(stream);
        setHasPermission(true);
        await updateDeviceList();

        const track = stream.getVideoTracks()[0];
        if (track) {
          const settings = track.getSettings();
          if (settings.deviceId) {
            setSelectedDeviceId(settings.deviceId);
          }

          // Check capabilities (Torch & Zoom & Focus)
          const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};

          if (capabilities.torch) {
            setTorchAvailable(true);
          } else {
            setTorchAvailable(false);
          }

          // Foco contínuo sempre que a lente suportar (código de perto).
          if (capabilities.focusMode?.includes('continuous')) {
            try { await (track as any).applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch {}
          }
          if (capabilities.zoom) {
            setZoomAvailable(true);
            setTrackZoomSupported(true);
            setMinZoom(capabilities.zoom.min || 1);
            setMaxZoom(capabilities.zoom.max || 4);
            setCurrentZoom(capabilities.zoom.min || 1);
          } else {
            // Sem zoom da lente: zoom digital por escala da imagem.
            setZoomAvailable(true);
            setTrackZoomSupported(false);
            setMinZoom(1);
            setMaxZoom(3);
            setCurrentZoom(1);
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          videoRef.current.muted = true;
          try {
            await videoRef.current.play();
          } catch (playErr) {
            console.warn('Video auto-play warning:', playErr);
          }
        }
      } catch (err: any) {
        console.warn('Barcode Scanner camera initialization error:', err);
        setHasPermission(false);
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setErrorMessage('Permissão da câmera não autorizada. Digite o código de barras ou envie uma foto.');
        } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          setErrorMessage('Nenhuma câmera encontrada no dispositivo.');
        } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
          setErrorMessage('A câmera está ocupada por outro processo. Clique em "Tentar Novamente".');
        } else {
          setErrorMessage('Não foi possível conectar à câmera. Você pode tentar novamente, digitar o código ou enviar foto.');
        }
      }
    },
    [stopCurrentStream]
  );

  // Initialize camera on mount or device switch
  useEffect(() => {
    isMountedRef.current = true;
    startCamera(selectedDeviceId || undefined);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopCurrentStream();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', stopCurrentStream);

    return () => {
      isMountedRef.current = false;
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', stopCurrentStream);
      stopCurrentStream();
    };
  }, [selectedDeviceId, startCamera, stopCurrentStream]);

  // Handler for success detection
  const handleSuccessDetection = useCallback(
    (detectedText: string, productData?: any) => {
      const clean = normalizeBarcode(detectedText) || (productData?.barcode ? normalizeBarcode(productData.barcode) : '') || detectedText;
      if (!clean && (!productData || !productData.name)) return;

      playBeep();
      setIsProcessing(true);
      setLastScannedCode(clean || productData?.name || 'Identificado');

      // Stop camera tracks immediately so device hardware is fully released for subsequent calls
      stopCurrentStream();

      // Brief pause to give visual feedback before triggering callback
      setTimeout(() => {
        onDetected(clean, productData);
      }, 350);
    },
    [onDetected, stopCurrentStream]
  );

  // Alimenta o confirmador: só aceita após foco + leituras iguais válidas.
  const feedScan = useCallback((raw: string): boolean => {
    const r = confirmerRef.current.feed(raw, Date.now());
    if (r.status === 'focusing') setScanFeedback('Focando… segure o código no quadro');
    else if (r.status === 'confirming') setScanFeedback(`Confirmando código… ${r.reads}/${r.required}`);
    else if (r.status === 'accepted') { handleSuccessDetection(r.code); return true; }
    return false;
  }, [handleSuccessDetection]);

  // Real-time Optical Loop (Hardware Native BarcodeDetector + ZXing Fallback)
  useEffect(() => {
    if (!videoRef.current || hasPermission === false || isProcessing || isAiProcessing) {
      return;
    }

    let animationFrameId: number;
    let isMounted = true;

    // Check for native BarcodeDetector API (fastest & hardware-accelerated on Chrome/Android/Safari)
    const hasNativeBarcodeDetector = 'BarcodeDetector' in window;
    let nativeDetector: any = null;

    if (hasNativeBarcodeDetector) {
      try {
        const formats = [
          'ean_13',
          'ean_8',
          'upc_a',
          'upc_e',
          'code_128',
          'code_39',
          'itf',
          'qr_code'
        ];
        nativeDetector = new (window as any).BarcodeDetector({ formats });
      } catch (e) {
        console.warn('Native BarcodeDetector constructor failed, using ZXing:', e);
      }
    }

    // Configure ZXing with specific formats and TRY_HARDER for precision
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.ITF,
      BarcodeFormat.QR_CODE
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);

    const zxingReader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 250 });
    zxingReaderRef.current = zxingReader;

    let zxingControls: any = null;

    const startDetectionLoop = async () => {
      // 1. If Native BarcodeDetector is available, run high-speed frame loop
      if (nativeDetector && videoRef.current) {
        const scanFrame = async () => {
          if (!isMounted || isProcessing || isAiProcessing) return;

          if (
            videoRef.current &&
            videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA &&
            !videoRef.current.paused
          ) {
            try {
              const barcodes = await nativeDetector.detect(videoRef.current);
              if (barcodes && barcodes.length > 0) {
                const rawValue = barcodes[0].rawValue;
                if (rawValue && feedScan(rawValue)) return;
              }
            } catch {
              // Frame dropped or not ready
            }
          }

          animationFrameId = requestAnimationFrame(scanFrame);
        };

        animationFrameId = requestAnimationFrame(scanFrame);
      } else if (videoRef.current) {
        // 2. Fallback to ZXing continuous video element decode
        try {
          zxingControls = await zxingReader.decodeFromVideoElement(
            videoRef.current,
            (result, error) => {
              if (result && !isProcessing && !isAiProcessing) {
                const text = result.getText();
                if (text) feedScan(text);
              }
            }
          );
        } catch (zxingErr) {
          console.warn('ZXing video element binding error:', zxingErr);
        }
      }
    };

    startDetectionLoop();

    return () => {
      isMounted = false;
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (zxingControls && typeof zxingControls.stop === 'function') {
        try {
          zxingControls.stop();
        } catch {}
      }
      if (zxingReaderRef.current) {
        try {
          (zxingReaderRef.current as any).reset?.();
        } catch {}
      }
    };
  }, [hasPermission, isProcessing, isAiProcessing, feedScan]);

  // Capture Photo & Analyze with Gemini AI Vision (Guaranteed 100% reading)
  const handleCaptureAndAiScan = async (base64Image?: string) => {
    try {
      setIsAiProcessing(true);
      setAiStatusMessage('Analisando foto...');

      let imageToSend = base64Image;

      // If no image passed, grab frame from video element
      if (!imageToSend && videoRef.current) {
        const video = videoRef.current;
        const canvas = canvasRef.current || document.createElement('canvas');
        const w = video.videoWidth || video.clientWidth || 1280;
        const h = video.videoHeight || video.clientHeight || 720;
        canvas.width = w > 0 ? w : 1280;
        canvas.height = h > 0 ? h : 720;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          try {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            imageToSend = canvas.toDataURL('image/jpeg', 0.92);
          } catch (drawErr) {
            console.warn('Canvas drawImage error, trying fallback method:', drawErr);
          }
        }
      }

      // If still no image, try capturing via MediaStream Track if available
      if (!imageToSend && mediaStream && videoRef.current) {
        try {
          const track = mediaStream.getVideoTracks()[0];
          if (track && (window as any).ImageCapture) {
            const imageCapture = new (window as any).ImageCapture(track);
            const blob = await imageCapture.takePhoto();
            imageToSend = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
          }
        } catch (icErr) {
          console.warn('ImageCapture API error:', icErr);
        }
      }

      if (!imageToSend) {
        throw new Error('Não foi possível capturar a imagem da câmera. Por favor, tente enviar uma foto ou digitar o código.');
      }

      // 1. Try instant client-side static image decode first
      try {
        const img = new Image();
        img.src = imageToSend;
        await new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
          BarcodeFormat.CODE_128,
          BarcodeFormat.CODE_39
        ]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const staticReader = new BrowserMultiFormatReader(hints);
        const localResult = await staticReader.decodeFromImageElement(img);
        if (localResult && localResult.getText()) {
          const rawCode = localResult.getText().trim();
          if (rawCode) {
            setAiStatusMessage(`✓ Código lido: ${rawCode}`);
            handleSuccessDetection(rawCode);
            setIsAiProcessing(false);
            return;
          }
        }
      } catch (localErr) {
        // Continue to server AI Vision
      }

      // 2. Call server AI vision endpoint
      setAiStatusMessage('Identificando produto e código com Inteligência Artificial...');
      const response = await fetch('/api/products/scan-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageToSend,
          mimeType: 'image/jpeg'
        })
      });

      let data: any = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        try {
          data = await response.json();
        } catch {
          data = null;
        }
      } else {
        const rawText = await response.text();
        console.warn('AI Vision scan non-JSON response:', rawText);
        data = {
          found: false,
          message: rawText.toLowerCase().includes('rate') || rawText.toLowerCase().includes('exceeded')
            ? 'Limite temporário de requisições da IA atingido. Tente novamente em instantes ou utilize o leitor de código de barras.'
            : 'Serviço de IA temporariamente ocupado. Tente novamente ou digite o código de barras.'
        };
      }

      if (data && data.found && (data.barcode || data.product?.barcode || data.product?.name)) {
        const detectedCode = data.barcode || data.product?.barcode || (data.product?.name ? `PRD-${Date.now().toString().slice(-6)}` : '');
        setAiStatusMessage(`✓ Identificado com sucesso: ${data.product?.name || detectedCode}`);
        handleSuccessDetection(detectedCode, data.product);
      } else {
        setAiStatusMessage(
          data?.message || 'Produto ou código não detectado com nitidez. Tente focar no rótulo frontal ou digitar o código.'
        );
        setTimeout(() => setAiStatusMessage(null), 4000);
      }
    } catch (err: any) {
      console.error('Error during AI Vision scan:', err);
      setAiStatusMessage('Não foi possível processar a imagem no momento. Tente digitar o código.');
      setTimeout(() => setAiStatusMessage(null), 3000);
    } finally {
      setIsAiProcessing(false);
    }
  };

  // Handle File Upload from Gallery/Photo Picker
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      if (base64) {
        handleCaptureAndAiScan(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  // Toggle Torch
  const toggleTorch = async () => {
    if (!mediaStream) return;
    try {
      const track = mediaStream.getVideoTracks()[0];
      if (track) {
        const nextTorch = !torchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextTorch }]
        });
        setTorchOn(nextTorch);
      }
    } catch {
      // Torch not supported
    }
  };

  // Change Zoom Level
  const handleZoomChange = async (nextZoom: number) => {
    const clamped = Math.min(maxZoom, Math.max(minZoom, nextZoom));
    setCurrentZoom(clamped);
    if (!mediaStream || !trackZoomSupported) return;
    try {
      const track = mediaStream.getVideoTracks()[0];
      if (track) await (track as any).applyConstraints({ advanced: [{ zoom: clamped }] });
    } catch {}
  };

  // Pinça para zoom no visor.
  const handlePinch = (e: React.TouchEvent) => {
    if (e.touches.length !== 2) { pinchRef.current = null; return; }
    const [a, b] = [e.touches[0], e.touches[1]];
    const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (!pinchRef.current) { pinchRef.current = { dist, zoom: currentZoom }; return; }
    handleZoomChange(pinchRef.current.zoom * (dist / pinchRef.current.dist));
  };

  const getCameraLabel = (device: MediaDeviceInfo, index: number) => cameraLabel(device, index);

  // Botão Macro: alterna principal <-> macro (ou ultra-wide/outra traseira).
  const macroCandidate = pickMacroCamera(videoDevices, macroOn ? null : selectedDeviceId);
  const handleToggleMacro = () => {
    if (!macroOn) {
      const macro = pickMacroCamera(videoDevices, selectedDeviceId);
      if (macro) { setSelectedDeviceId(macro.deviceId); setMacroOn(true); }
    } else {
      const main = pickMainCamera(videoDevices);
      if (main) setSelectedDeviceId(main.deviceId);
      setMacroOn(false);
    }
    setShowCameraMenu(false);
  };

  // Switch to specific camera
  const handleSelectCamera = (deviceId: string) => {
    const dev = videoDevices.find((d) => d.deviceId === deviceId);
    setMacroOn(!!dev && (isMacroCamera(dev) || isUltraWideCamera(dev)));
    setSelectedDeviceId(deviceId);
    setShowCameraMenu(false);
  };

  // Switch to next available camera
  const handleSwitchCamera = () => {
    if (videoDevices.length <= 1) return;
    const currentIndex = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % videoDevices.length;
    setSelectedDeviceId(videoDevices[nextIndex].deviceId);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeBarcode(manualCode);
    if (!clean) return;
    handleSuccessDetection(clean);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col text-white my-auto max-h-[94vh]">
        {/* Hidden Canvas for High-Res Snapshotting */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Hidden File Input for Gallery Photos */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Camera className="w-4.5 h-4.5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                Leitor de Código de Barras
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold border border-emerald-500/30">
                  Super Rápido & IA
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Alinhe o código de barras no quadro ou tire uma foto com IA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewfinder & Video Box */}
        <div className="keep-dark relative bg-black w-full aspect-4/3 sm:aspect-16/10 flex items-center justify-center overflow-hidden touch-none" onTouchMove={handlePinch} onTouchEnd={() => { pinchRef.current = null; }}>
          {hasPermission !== false ? (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                style={{
                  transform: !trackZoomSupported && currentZoom > 1 ? `scale(${currentZoom})` : 'none',
                  transformOrigin: 'center center',
                  transition: 'transform 0.2s ease'
                }}
                className="w-full h-full object-cover"
              />

              {/* Viewfinder Target Overlay */}
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4 pb-20">
                <div className="relative w-64 sm:w-72 h-36 border-2 border-dashed border-amber-400/90 rounded-2xl flex items-center justify-center bg-black/20 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]">
                  {/* Glowing Corners */}
                  <div className="absolute -top-1.5 -left-1.5 w-7 h-7 border-t-4 border-l-4 border-amber-400 rounded-tl-xl shadow-[0_0_8px_#f59e0b]" />
                  <div className="absolute -top-1.5 -right-1.5 w-7 h-7 border-t-4 border-r-4 border-amber-400 rounded-tr-xl shadow-[0_0_8px_#f59e0b]" />
                  <div className="absolute -bottom-1.5 -left-1.5 w-7 h-7 border-b-4 border-l-4 border-amber-400 rounded-bl-xl shadow-[0_0_8px_#f59e0b]" />
                  <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 border-b-4 border-r-4 border-amber-400 rounded-br-xl shadow-[0_0_8px_#f59e0b]" />

                  {/* Red / Amber Laser Line */}
                  <div className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_12px_#ef4444] animate-pulse" />

                  {isProcessing && (
                    <div className="bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-xl animate-bounce">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{lastScannedCode || 'Código Lido!'}</span>
                    </div>
                  )}

                  {isAiProcessing && (
                    <div className="bg-amber-500 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-xl animate-pulse">
                      <Sparkles className="w-4 h-4 animate-spin" />
                      <span>Analisando com IA...</span>
                    </div>
                  )}
                </div>

                {/* Subtitle helper badge */}
                <div className="keep-dark mt-3 bg-black px-3.5 py-1.5 rounded-full border border-amber-400/70 text-center shadow-lg">
                  <span className="text-[11px] font-medium text-amber-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                    {scanFeedback}
                  </span>
                </div>
              </div>

              {/* Floating Camera Controls Top-Right */}
              <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                {/* Torch / Flash Button */}
                {torchAvailable && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center backdrop-blur-md transition-all ${
                      torchOn
                        ? 'bg-amber-400 text-slate-950 shadow-[0_0_12px_#f59e0b]'
                        : 'bg-white text-slate-950 hover:bg-amber-100 border border-slate-300 shadow-lg'
                    }`}
                    title="Ligar/Desligar Lanterna"
                  >
                    <Zap className="w-4 h-4" />
                  </button>
                )}

                {videoDevices.length > 1 && (
                  <div className="keep-dark flex rounded-xl overflow-hidden border-2 border-white shadow-lg" role="group" aria-label="Lente principal ou macro">
                    <button type="button" onClick={() => { if (macroOn) handleToggleMacro(); }}
                      className={`h-10 px-3 text-sm font-extrabold ${!macroOn ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-950 hover:bg-amber-100'}`}
                      title="Câmera traseira principal">
                      Principal
                    </button>
                    <button type="button" onClick={() => { if (!macroOn) handleToggleMacro(); }}
                      className={`h-10 px-3 text-sm font-extrabold ${macroOn ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-950 hover:bg-amber-100'}`}
                      title="Lente macro para código pequeno, bem de perto">
                      Macro
                    </button>
                  </div>
                )}
                {/* Multiple Cameras / Lenses Menu Button */}
                {videoDevices.length > 1 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowCameraMenu(!showCameraMenu)}
                      className="keep-dark h-10 px-3 rounded-xl bg-white hover:bg-amber-100 text-slate-950 flex items-center gap-1.5 border-2 border-white transition-all text-sm font-extrabold shadow-lg"
                      title="Escolher lente traseira (principal / macro)"
                    >
                      <SwitchCamera className="w-4 h-4 text-slate-950" />
                      <span>Lente ({videoDevices.length})</span>
                    </button>

                    {/* Camera Selector Dropdown Menu */}
                    {showCameraMenu && (
                      <div className="keep-dark absolute right-0 top-12 w-56 bg-white border-2 border-slate-300 rounded-2xl p-2 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                        <div className="text-xs font-extrabold text-slate-900 px-2 py-1 flex items-center justify-between border-b border-slate-200 mb-1">
                          <span>Lentes traseiras</span>
                          <button
                            type="button"
                            onClick={() => setShowCameraMenu(false)}
                            className="text-slate-700 hover:text-slate-950"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="space-y-1 max-h-48 overflow-y-auto">
                          {videoDevices.map((device, idx) => {
                            const isSelected = device.deviceId === selectedDeviceId;
                            const friendlyName = getCameraLabel(device, idx);
                            return (
                              <button
                                key={device.deviceId || idx}
                                type="button"
                                onClick={() => handleSelectCamera(device.deviceId)}
                                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm flex items-center justify-between transition-colors ${
                                  isSelected
                                    ? 'bg-amber-400 text-slate-950 font-extrabold'
                                    : 'bg-white text-slate-950 font-bold hover:bg-amber-100'
                                }`}
                              >
                                <span className="truncate pr-2">{friendlyName}</span>
                                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Floating Zoom Switcher Bottom-Left */}
              {zoomAvailable && !showCameraMenu && (
                <div className="keep-dark absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white p-1.5 rounded-xl border-2 border-white shadow-lg z-20">
                  <ZoomIn className="w-4 h-4 text-slate-950 ml-1 mr-0.5" />
                  {[1, 1.5, 2, 3].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => handleZoomChange(z)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg font-extrabold transition-colors ${
                        Math.abs(currentZoom - z) < 0.2
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white text-slate-950 hover:bg-amber-100'
                      }`}
                    >
                      {z}x
                    </button>
                  ))}
                  <input type="range" min={minZoom} max={maxZoom} step={0.1} value={currentZoom}
                    onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                    className="w-16 sm:w-20 accent-amber-500" aria-label="Zoom" />
                </div>
              )}
            </>
          ) : (
            <div className="p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/30">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-300 max-w-xs mx-auto leading-relaxed">
                {errorMessage || 'Câmera indisponível. Você pode carregar uma foto, tentar novamente ou digitar o código.'}
              </p>
              <button
                type="button"
                onClick={() => startCamera(selectedDeviceId || undefined)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all active:scale-95 shadow-md shadow-amber-500/20"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reconectar Câmera</span>
              </button>
            </div>
          )}
        </div>

        {/* AI Snapshot & Upload Bar */}
        <div className="bg-slate-950 px-4 py-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {/* Action 1: Capture snapshot frame with Gemini Vision */}
            <button
              type="button"
              disabled={isAiProcessing || isProcessing}
              onClick={() => handleCaptureAndAiScan()}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tirar Foto & Ler com IA</span>
            </button>

            {/* Action 2: Upload photo from file/gallery */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 border border-slate-700 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
              <span>Foto da Galeria</span>
            </button>
          </div>

          <span className="text-[10px] text-slate-400">
            Dica: Se o código for curvo ou reflexivo, use <b>Tirar Foto</b>
          </span>
        </div>

        {/* AI Status Feedback */}
        {aiStatusMessage && (
          <div className="bg-amber-500/10 border-t border-amber-500/30 px-4 py-2 text-xs text-amber-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-amber-400" />
            <span className="leading-tight">{aiStatusMessage}</span>
          </div>
        )}

        {/* Manual Code Input & Fallback */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-2.5">
          <form onSubmit={handleManualSubmit} className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-amber-400" />
              Ou digite o código numérico (EAN / GTIN / UPC):
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(normalizeBarcode(e.target.value))}
                placeholder="Ex: 7898625791556"
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
              />
              <button
                type="submit"
                disabled={!manualCode || manualCode.length < 5}
                className="bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold px-4 py-2 rounded-xl text-xs transition-all disabled:opacity-50 border border-slate-700 flex items-center gap-1.5"
              >
                <span>Usar Código</span>
              </button>
            </div>
          </form>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
            <span>Suporta EAN-13, EAN-8, UPC, Code-128 e QR Code</span>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-200 underline"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
