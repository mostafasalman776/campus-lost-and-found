import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/contexts/ToastContext'
import { notifyError } from '@/utils/notify'
import { ITEM_CATEGORIES, type FoundItem, type FoundItemInput, type ItemCategory } from '@/types/models'
import { foundItemsService } from '../services/foundItemsService'
import { storageService } from '../services/storageService'
import { foundItemSchema, localDateString as today, type FoundItemFormValues } from '../types/schema'
import { ImageUploader } from './ImageUploader'

type Props = {
  open: boolean
  onClose: () => void
  onSaved: () => void
  userId: string
  item?: FoundItem | null
}

export function FoundItemForm({ open, onClose, onSaved, userId, item }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FoundItemFormValues>({
    resolver: zodResolver(foundItemSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: {
      title: '',
      category: 'Electronics',
      description: '',
      additionalDetails: '',
      locationFound: '',
      dateFound: today(),
    },
  })

  useEffect(() => {
    if (!open) return
    setFile(null)
    setProgress(0)
    setImageError(null)
    reset(
      item
        ? {
            title: item.title,
            category: item.category,
            description: item.description,
            additionalDetails: item.additionalDetails ?? '',
            locationFound: item.locationFound,
            dateFound: item.dateFound,
          }
        : {
            title: '',
            category: 'Electronics',
            description: '',
            additionalDetails: '',
            locationFound: '',
            dateFound: today(),
          },
    )
  }, [open, item, reset])

  const onSubmit = async (values: FoundItemFormValues) => {
    if (!file && !item?.imageUrl) {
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
        : (item?.imageUrl as string)

      const payload: FoundItemInput = {
        title: values.title,
        description: values.description,
        additionalDetails: values.additionalDetails || null,
        category: values.category as ItemCategory,
        imageUrl,
        locationFound: values.locationFound,
        dateFound: values.dateFound,
      }

      if (item) {
        await foundItemsService.update(item.id, payload)
        if (file && previousImage) await storageService.removeFoundItemImage(previousImage)
        toast.success('notifications.itemUpdated')
      } else {
        await foundItemsService.create(userId, payload)
        toast.success('notifications.itemCreated')
      }
      onSaved()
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
      description={t('itemForm.subtitle')}
      wide
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="found-item-form" loading={submitting}>
            {item ? t('itemForm.submitSave') : t('itemForm.submitCreate')}
          </Button>
        </>
      }
    >
      <form id="found-item-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label={t('itemForm.title')} htmlFor="item-title" error={errors.title?.message}>
          <Input id="item-title" placeholder={t('itemForm.titlePlaceholder')} {...register('title')} />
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

        <Field label={t('itemForm.image')} error={imageError ?? undefined}>
          <ImageUploader file={file} existingUrl={item?.imageUrl} onChange={setFile} progress={progress} disabled={submitting} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('itemForm.location')} htmlFor="item-location" error={errors.locationFound?.message}>
            <Input id="item-location" placeholder={t('itemForm.locationPlaceholder')} {...register('locationFound')} />
          </Field>
          <Field label={t('itemForm.dateFound')} htmlFor="item-date" error={errors.dateFound?.message}>
            <Input id="item-date" type="date" max={today()} {...register('dateFound')} />
          </Field>
        </div>

        <Field label={t('itemForm.additionalDetails')} htmlFor="item-details" error={errors.additionalDetails?.message}>
          <Textarea id="item-details" rows={2} placeholder={t('itemForm.additionalPlaceholder')} {...register('additionalDetails')} />
        </Field>
      </form>
    </Modal>
  )
}
