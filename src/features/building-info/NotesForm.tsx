// The notes about a flat's building (openspec: building-info, "Notes about
// the building"): five short texts in one form, with a note that everyone
// with access to the flat sees them and that door codes don't belong in them.
import Typography from '@mui/material/Typography'
import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import type { z } from 'zod'
import { ReasonAlert } from '#/components/ReasonAlert'
import { TextField } from '#/components/form/TextField'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import type { BuildingNotes } from './building-info.repository.server'
import { FormFrame } from './FormFrame'
import { saveBuildingNotes } from './functions'
import { NOTE_KEYS, noteLabel } from './labels'
import { notesFields } from './schemas'

interface Props {
  propertyId: string
  /** The saved texts; none when nothing has been written. */
  notes: BuildingNotes | null
  onClose: () => void
  onDone: () => void
}

export function NotesForm(props: Props) {
  const [alert, setAlert] = useState<AlertReason>()
  const defaultValues: z.input<typeof notesFields> = {
    sauna: props.notes?.sauna ?? '',
    laundry: props.notes?.laundry ?? '',
    waste: props.notes?.waste ?? '',
    parking: props.notes?.parking ?? '',
    other: props.notes?.other ?? '',
  }
  const form = useForm({
    defaultValues,
    validators: { onChange: notesFields },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      try {
        const result = await saveBuildingNotes({
          data: { ...value, propertyId: props.propertyId },
        })
        if (result.ok) {
          props.onDone()
        } else {
          setAlert(result.reason)
        }
      } catch (error) {
        clientLog.error('building_info.notes_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(submitting) => (
        <FormFrame
          title={m.building_notes_title()}
          saveLabel={m.building_save_notes()}
          submitting={submitting}
          onSubmit={() => void form.handleSubmit()}
          onClose={props.onClose}
        >
          <Typography variant="body2" color="text.secondary">
            {m.building_notes_hint()}
          </Typography>
          {NOTE_KEYS.map((key) => (
            <form.Field key={key} name={key}>
              {(field) => (
                <TextField
                  field={field}
                  label={noteLabel[key]()}
                  multiline
                  minRows={2}
                  fullWidth
                />
              )}
            </form.Field>
          ))}
          {alert === undefined ? null : <ReasonAlert reason={alert} />}
        </FormFrame>
      )}
    </form.Subscribe>
  )
}
