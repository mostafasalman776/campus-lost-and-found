import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/contexts/ToastContext'
import { notifyError } from '@/utils/notify'
import { ITEM_CATEGORIES, type FoundItem, type FoundItemInput, type ItemCategory, type ItemKind } from '@/types/models'
import { cn } from '@/utils/cn'
import { foundItemsService } from '../services/foundItemsService'
import { storageService } from '../services/storageService'
import { foundItemSchema, localDateString as today, type FoundItemFormValues } from '../types/schema'
import { ImageUploader } from './ImageUploader'

type Props = {
  open: boolean
  onClose: () => void
  onSaved: (kind: ItemKind) => void
  userId: string
  defaultKind: ItemKind
  item?: FoundItem | null
}

export function FoundItemForm({ open, onClose, onSaved, userId, item, defaultKind }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)

  const [kind, setKind] = useState<ItemKind>(defaultKind)
  const lost = kind === 'lost'

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FoundItemFormValues>({
    resolver: zodResolver(
      foundItemSchema((key, values) => (values ? t(key, values) : t(key)), kind, Boolean(item?.verificationQuestion)),
    ),
    defaultValues: {
      title: '',
      category: 'Electronics',
      description: '',
      additionalDetails: '',
      locationFound: '',
      dateFound: today(),
      verificationQuestion: '',
      verificationAnswer: '',
    },
  })

  useEffect(() => {
    if (!open) return
    setFile(null)
    setProgress(0)
    setImageError(null)
    setKind(item?.kind ?? defaultKind)
    reset(
      item
        ? {
            title: item.title,
            category: item.category,
            description: item.description,
            additionalDetails: item.additionalDetails ?? '',
            locationFound: item.locationFound,
            dateFound: item.dateFound,
            verificationQuestion: item.verificationQuestion ?? '',
            verificationAnswer: '',
          }
        : {
            title: '',
            category: 'Electronics',
            description: '',
            additionalDetails: '',
            locationFound: '',
            dateFound: today(),
            verificationQuestion: '',
            verificationAnswer: '',
          },
    )
  }, [open, item, defaultKind, reset])

  const onSubmit = async (values: FoundItemFormValues) => {
    const questionChanged = item?.verificationQuestion && values.verificationQuestion !== item.verificationQuestion
    if (!lost && questionChanged && !values.verificationAnswer) {
      setError('verificationAnswer', { message: t('errors.validation.required') })
      return
    }
    if (!lost && !file && !item?.imageUrl) {
      setImageError(t('errors.validation.requiredImage'))
      return
    }
    setSubmitting(true)
    setImageError(null)
    setProgress(0)
    const previousImage = item?.imageUrl ?? null
    try {
      const imageUrl = file
        ? await storageService.uploadFoundItemImage(userId, file, setProgress)
        : (item?.imageUrl ?? null)

      const payload: FoundItemInput = {
        title: values.title,
        description: values.description,
        additionalDetails: values.additionalDetails || null,
        category: values.category as ItemCategory,
        imageUrl,
        locationFound: values.locationFound,
        dateFound: values.dateFound,
        kind,
        verificationQuestion: lost ? undefined : values.verificationQuestion,
        verificationAnswer: lost ? undefined : values.verificationAnswer,
      }

      if (item) {
        await foundItemsService.update(item.id, payload)
        if (file && previousImage) await storageService.removeFoundItemImage(previousImage)
        toast.success('notifications.itemUpdated')
      } else {
        await foundItemsService.create(userId, payload)
        toast.success('notifications.itemCreated')
      }
      onSaved(kind)
      onClose()
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setSubmitting(false)
      setProgress(0)
    }
  }

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={item ? t('itemForm.editTitle') : t('itemForm.createTitle')}
      description={t(lost ? 'itemForm.lostSubtitle' : 'itemForm.subtitle')}
      wide
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="found-item-form" loading={submitting}>
            {item ? t('itemForm.submitSave') : t(lost ? 'itemForm.submitLost' : 'itemForm.submitCreate')}
          </Button>
        </>
      }
    >
      <form id="found-item-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {!item && (
          <div role="group" aria-label={t('itemForm.kindLabel')} className="flex gap-1 rounded-[10px] border border-line p-1">
            {(['found', 'lost'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
                className={cn('h-10 flex-1 rounded-[8px] text-sm font-semibold transition-colors', kind === option ? 'bg-brand text-white' : 'text-muted hover:text-ink')}
              >
                {t(option === 'found' ? 'itemForm.kindFound' : 'itemForm.kindLost')}
              </button>
            ))}
          </div>
        )}

        <Field label={t(lost ? 'itemForm.lostTitle' : 'itemForm.title')} htmlFor="item-title" error={errors.title?.message}>
          <Input id="item-title" placeholder={t(lost ? 'itemForm.lostTitlePlaceholder' : 'itemForm.titlePlaceholder')} {...register('title')} />
        </Field>

        <Field label={t('itemForm.category')} htmlFor="item-category" error={errors.category?.message}>
          <Select id="item-category" {...register('category')}>
            {ITEM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(`common.categories.${category}`)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('itemForm.description')} htmlFor="item-description" error={errors.description?.message}>
          <Textarea id="item-description" rows={4} placeholder={t('itemForm.descriptionPlaceholder')} {...register('description')} />
        </Field>

        <Field label={t(lost ? 'itemForm.imageOptional' : 'itemForm.image')} error={imageError ?? undefined}>
          <ImageUploader file={file} existingUrl={item?.imageUrl} onChange={setFile} progress={progress} disabled={submitting} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t(lost ? 'itemForm.lostLocation' : 'itemForm.location')} htmlFor="item-location" error={errors.locationFound?.message}>
            <Input id="item-location" placeholder={t('itemForm.locationPlaceholder')} {...register('locationFound')} />
          </Field>
          <Field label={t(lost ? 'itemForm.dateLost' : 'itemForm.dateFound')} htmlFor="item-date" error={errors.dateFound?.message}>
            <Input id="item-date" type="date" max={today()} {...register('dateFound')} />
          </Field>
        </div>

        {!lost && (
          <>
            <Field label={t('itemForm.question')} htmlFor="item-question" error={errors.verificationQuestion?.message}>
              <Input id="item-question" placeholder={t('itemForm.questionPlaceholder')} {...register('verificationQuestion')} />
            </Field>
            <Field
              label={t('itemForm.answer')}
              htmlFor="item-answer"
              hint={t(item?.verificationQuestion ? 'itemForm.answerKeep' : 'itemForm.answerHint')}
              error={errors.verificationAnswer?.message}
            >
              <Input id="item-answer" autoComplete="off" {...register('verificationAnswer')} />
            </Field>
            <Field label={t('itemForm.additionalDetails')} htmlFor="item-details" error={errors.additionalDetails?.message}>
              <Textarea id="item-details" rows={2} placeholder={t('itemForm.additionalPlaceholder')} {...register('additionalDetails')} />
            </Field>
          </>
        )}
      </form>
    </Modal>
  )
}
