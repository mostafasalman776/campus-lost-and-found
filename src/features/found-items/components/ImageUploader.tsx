import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePlus, UploadCloud, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, isAllowedImage, optimizeImage } from '@/utils/image'

type Props = {
  file: File | null
  existingUrl?: string | null
  onChange: (file: File | null) => void
  progress: number
  disabled?: boolean
}

export function ImageUploader({ file, existingUrl, onChange, progress, disabled }: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!file) {
      setPreview(existingUrl ?? null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file, existingUrl])

  const accept = async (candidate?: File | null) => {
    if (!candidate) return
    if (!isAllowedImage(candidate)) {
      setError(t('itemForm.imageErrors.type'))
      return
    }
    // The limit applies to what gets uploaded, so measure after compression.
    if ((await optimizeImage(candidate)).size > MAX_IMAGE_BYTES) {
      setError(t('itemForm.imageErrors.size'))
      return
    }
    setError(null)
    onChange(candidate)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    if (!disabled) void accept(event.dataTransfer.files?.[0])
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={(event) => void accept(event.target.files?.[0])}
        disabled={disabled}
      />

      {preview ? (
        <div className="overflow-hidden rounded-[10px] border border-line">
          <div className="relative aspect-[16/10] bg-canvas">
            <img src={preview} alt={t('itemForm.preview')} className="h-full w-full object-cover" />
            {!disabled && (
              <button
                type="button"
                onClick={() => {
                  onChange(null)
                  setPreview(existingUrl ?? null)
                  if (inputRef.current) inputRef.current.value = ''
                }}
                className="absolute end-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm hover:bg-white"
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <p className="truncate text-xs text-muted">{file?.name ?? existingUrl?.split('/').pop()}</p>
            {!disabled && (
              <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
                {t('itemForm.changeImage')}
              </Button>
            )}
          </div>
          {progress > 0 && progress < 100 && (
            <div className="border-t border-line px-3 py-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-[#eee]">
                <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] text-muted">{t('itemForm.uploading', { progress })}</p>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center rounded-[10px] border border-dashed px-4 py-8 text-center transition-colors ${
            dragging ? 'border-brand bg-[#FFF6F6]' : 'border-line bg-canvas'
          }`}
        >
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#FDECEC] text-brand">
            {dragging ? <UploadCloud size={21} /> : <ImagePlus size={21} />}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={disabled}>
            {t('itemForm.chooseImage')}
          </Button>
          <p className="mt-2 text-xs text-muted">{t('itemForm.imageHint')}</p>
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}
