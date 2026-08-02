import React, { useRef, useState } from 'react';
import { Upload, Link as LinkIcon, X, Image as ImageIcon, Camera } from 'lucide-react';
import { compressImageFile } from '../utils/imageUtils';

interface ImageUploadInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  aspect?: 'square' | 'wide';
  className?: string;
}

export const ImageUploadInput: React.FC<ImageUploadInputProps> = ({
  value,
  onChange,
  label,
  placeholder = 'Cole a URL da imagem ou envie um arquivo...',
  aspect = 'square',
  className = ''
}) => {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [isCompressing, setIsCompressing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    try {
      setIsCompressing(true);
      const base64 = await compressImageFile(file, aspect === 'square' ? 500 : 800, aspect === 'square' ? 500 : 450);
      onChange(base64);
    } catch (err: any) {
      alert(err.message || 'Erro ao processar imagem.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
      )}

      {/* Mode Switcher */}
      <div className="flex items-center gap-2 mb-1">
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
            mode === 'upload'
              ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-transparent'
          }`}
        >
          <Upload className="w-3 h-3" />
          Enviar Foto / Arquivo
        </button>

        <button
          type="button"
          onClick={() => setMode('url')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
            mode === 'url'
              ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-transparent'
          }`}
        >
          <LinkIcon className="w-3 h-3" />
          Link de URL Externa
        </button>
      </div>

      {/* Image Preview if present */}
      {value ? (
        <div className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center p-2">
          <img
            src={value}
            alt="Preview"
            className={`${
              aspect === 'square' ? 'w-20 h-20 rounded-lg object-cover' : 'w-full h-24 rounded-lg object-contain'
            } border border-slate-200 shadow-2xs`}
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-2 right-2 bg-slate-900/80 hover:bg-rose-600 text-white p-1.5 rounded-full transition-colors shadow-md"
            title="Remover Imagem"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : mode === 'upload' ? (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-3 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 ${
            dragActive
              ? 'border-amber-500 bg-amber-50/70'
              : 'border-slate-300 hover:border-amber-400 bg-slate-50/80 hover:bg-amber-50/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />

          {isCompressing ? (
            <div className="flex items-center gap-2 text-amber-700 text-xs font-semibold py-2">
              <div className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
              Processando imagem...
            </div>
          ) : (
            <>
              <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center border border-amber-200">
                <Camera className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Clique para escolher foto ou arraste aqui
                </p>
                <p className="text-[10px] text-slate-500">
                  Suporta JPG, PNG, WEBP (Galeria ou Câmera)
                </p>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="relative">
          <ImageIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-mono"
          />
        </div>
      )}
    </div>
  );
};
