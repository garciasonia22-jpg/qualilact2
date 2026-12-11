import React, { useRef } from 'react';
import type { UploadedImage } from '../types';
import { readFilesAsDataUrls } from '../utils/quality';

interface ImageUploaderProps {
  label: string;
  images: UploadedImage[];
  confirmed: boolean;
  onChange: (imgs: UploadedImage[]) => void;
  onConfirm: () => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label,
  images,
  confirmed,
  onChange,
  onConfirm,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const loaded = await readFilesAsDataUrls(e.target.files);
    if (loaded.length > 0) {
      onChange([...images, ...loaded]);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const removeAt = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <label className="ql-label">{label}</label>
      <div className="flex items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg"
          multiple
          onChange={handleFileChange}
          className="block w-full text-sm text-[#4B5563] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#EAF1FA] file:text-[#0056A3] hover:file:bg-[#DBEAFE] cursor-pointer bg-[#F4F4F4] border border-dashed border-[#CBD5E1] rounded-lg p-2"
        />
      </div>

      {images.length > 0 ? (
        <div className="mt-3">
          <div className="flex flex-wrap gap-3">
            {images.map((img, i) => {
              const shortName = img.name.length <= 16 ? img.name : img.name.slice(0, 14) + '…';
              return (
                <div key={`${img.name}-${i}`} className="flex flex-col items-center gap-1 relative">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="w-[140px] h-[140px] object-cover rounded-[10px] shadow-sm bg-[#F4F4F4]"
                    style={{ border: `2px solid ${confirmed ? '#16A34A' : '#D1D5DB'}` }}
                  />
                  <button
                    type="button"
                    onClick={() => removeAt(i)}
                    className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center shadow cursor-pointer"
                    title="Quitar imagen"
                  >
                    ×
                  </button>
                  {confirmed ? (
                    <div className="text-[#16A34A] text-xs font-semibold">✅ Guardada</div>
                  ) : (
                    <div className="text-[11px] text-[#6B7280]">{shortName}</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-3">
            {!confirmed ? (
              <button type="button" onClick={onConfirm} className="ql-btn-secondary text-sm">
                💾 GUARDAR IMÁGENES
              </button>
            ) : (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800 font-medium">
                ✅ Imágenes guardadas correctamente.
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#6B7280] mt-2">No se han adjuntado imágenes.</p>
      )}
    </div>
  );
};
