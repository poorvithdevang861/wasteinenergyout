import { useEffect, useId, useState } from 'react';
import { Camera, ImagePlus, Loader2, X } from 'lucide-react';
import { fetchAuthorizedBlobUrl } from '../lib/api';

export function PhotoUploadControl({
  onSelectFile,
  selectedFile = null,
  onClearFile,
  uploading = false,
  error = null,
  accept = 'image/jpeg,image/png,image/webp',
  variant = 'compact',
  label = 'Add photo',
  helperText = 'JPEG, PNG or WEBP up to 10 MB',
  count,
}: {
  onSelectFile: (file: File) => void;
  selectedFile?: File | null;
  onClearFile?: () => void;
  uploading?: boolean;
  error?: string | null;
  accept?: string;
  variant?: 'compact' | 'dropzone';
  label?: string;
  helperText?: string;
  count?: number;
}) {
  const inputId = useId();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  if (variant === 'dropzone') {
    return (
      <div>
        <div className="rounded-xl border border-dashed border-black/15 bg-[#fafafa] p-3.5 transition-ui hover:border-[#2f5d3a]/50">
          {selectedFile ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={selectedFile.name}
                    className="h-10 w-10 shrink-0 rounded-lg border border-black/10 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/10 bg-white">
                    <ImagePlus className="h-4 w-4 text-[#2f5d3a]" strokeWidth={1.5} />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-[#171717]">
                    {selectedFile.name}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#737373]">
                    {(selectedFile.size / 1024).toFixed(0)} KB
                  </div>
                </div>
              </div>
              {onClearFile && (
                <button
                  type="button"
                  onClick={onClearFile}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#737373] hover:bg-black/[0.05] hover:text-[#171717]"
                  aria-label="Remove selected file"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className="flex cursor-pointer items-center gap-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/10 bg-white text-[#2f5d3a]">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <ImagePlus className="h-4 w-4" strokeWidth={1.5} />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[#171717]">{label}</div>
                <div className="text-[11px] text-[#737373]">{helperText}</div>
              </div>
            </label>
          )}
          <input
            id={inputId}
            type="file"
            accept={accept}
            disabled={uploading}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSelectFile(f);
              e.target.value = '';
            }}
          />
        </div>
        {error && <div className="mt-1.5 text-[12px] text-[#dc2626]">{error}</div>}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-start">
      <label
        htmlFor={inputId}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-black/12 bg-[#fafafa] px-2.5 text-[12px] font-medium text-[#171717] transition-ui hover:border-[#2f5d3a] hover:bg-[#edf4ef]/60"
      >
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2f5d3a]" strokeWidth={1.5} />
        ) : (
          <Camera className="h-3.5 w-3.5 text-[#2f5d3a]" strokeWidth={1.5} />
        )}
        <span>{uploading ? 'Uploading...' : label}</span>
        {typeof count === 'number' && (
          <span className="rounded bg-black/[0.06] px-1.5 py-0.2 font-mono-tabular text-[11px] text-[#525252]">
            {count}
          </span>
        )}
      </label>
      <input
        id={inputId}
        type="file"
        accept={accept}
        disabled={uploading}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onSelectFile(f);
          e.target.value = '';
        }}
      />
      {error && <div className="mt-1 text-[11px] text-[#dc2626]">{error}</div>}
    </div>
  );
}

export function ListingImageThumb({
  imageId,
  filename,
}: {
  imageId: string;
  filename: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    fetchAuthorizedBlobUrl(`/supplier/listing-images/${imageId}`)
      .then((url) => {
        objectUrl = url;
        if (active) setSrc(url);
      })
      .catch(() => {
        // fallback cleanly
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imageId]);

  if (!src) {
    return (
      <div
        title={filename}
        className="h-12 w-12 rounded-lg border border-black/10 bg-[#f4f4f5]"
      />
    );
  }

  return (
    <img
      src={src}
      alt={filename}
      title={filename}
      className="h-12 w-12 rounded-lg border border-black/10 object-cover"
    />
  );
}
