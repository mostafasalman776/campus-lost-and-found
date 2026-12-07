import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/contexts/ToastContext'
import type { FoundItem } from '@/types/models'
import { notifyError } from '@/utils/notify'
import { claimsService } from './claimsService'

type Props = { item: FoundItem | null; onClose: () => void; onSent: () => void }

export function ClaimDialog({ item, onClose, onSent }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const [answer, setAnswer] = useState('')
  const [sending, setSending] = useState(false)

  const close = () => {
    setAnswer('')
    onClose()
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!item || !answer.trim()) return
    setSending(true)
    try {
      await claimsService.submit(item.id, answer)
      toast.success('notifications.claimSent')
      onSent()
      close()
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={Boolean(item)}
      onClose={close}
      title={t('claims.dialogTitle', { title: item?.title ?? '' })}
      description={t('claims.dialogBody')}
      footer={
        <>
          <Button type="button" variant="outline" onClick={close} disabled={sending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="claim-form" loading={sending} disabled={!answer.trim()}>
            {t('claims.send')}
          </Button>
        </>
      }
    >
      <form id="claim-form" onSubmit={(event) => void send(event)}>
        <Field label={item?.verificationQuestion ?? t('claims.genericQuestion')} htmlFor="claim-answer">
          <Input
            id="claim-answer"
            value={answer}
            maxLength={500}
            autoComplete="off"
            placeholder={t('claims.yourAnswer')}
            onChange={(event) => setAnswer(event.target.value)}
          />
        </Field>
      </form>
    </Modal>
  )
}
