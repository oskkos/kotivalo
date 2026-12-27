// Adding or changing a building contact (openspec: building-info, "Adding a
// building contact", "Changing and removing a building contact"). The form
// shows the fields of the chosen kind (`contact-fields.ts`); the server drops
// the rest, so a kind changed after typing loses what it doesn't have.
import Button from '@mui/material/Button'
import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import type { z } from 'zod'
import { ReasonAlert } from '#/components/ReasonAlert'
import { ChoiceField } from '#/components/form/ChoiceField'
import { TextField } from '#/components/form/TextField'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import type { BuildingContact } from './building-info.repository.server'
import { BUILDING_CONTACT_KINDS, hasDetail } from './contact-fields'
import { DeleteContactDialog } from './DeleteContactDialog'
import { FormFrame } from './FormFrame'
import { addBuildingContact, updateBuildingContact } from './functions'
import { kindLabel } from './labels'
import { contactFormSchema } from './schemas'

interface Props {
  propertyId: string
  /** The contact being changed; without it the form adds one. */
  editing?: BuildingContact
  onClose: () => void
  /** After saving or removing: back to the flat's page. */
  onDone: () => void
}

/** The form's values: the kind is empty until one is chosen. */
type Values = z.input<typeof contactFormSchema>

export function ContactForm(props: Props) {
  const { editing } = props
  const [alert, setAlert] = useState<AlertReason>()
  const [confirming, setConfirming] = useState(false)
  const defaultValues: Values = {
    kind: editing?.kind ?? '',
    name: editing?.name ?? '',
    phone: editing?.phone ?? '',
    onCallPhone: editing?.onCallPhone ?? '',
    email: editing?.email ?? '',
    websiteUrl: editing?.websiteUrl ?? '',
    faultReportUrl: editing?.faultReportUrl ?? '',
  }
  const form = useForm({
    defaultValues,
    validators: { onChange: contactFormSchema },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      try {
        const result = editing
          ? await updateBuildingContact({
              data: {
                ...value,
                propertyId: props.propertyId,
                contactId: editing.id,
              },
            })
          : await addBuildingContact({
              data: { ...value, propertyId: props.propertyId },
            })
        if (result.ok) {
          props.onDone()
        } else {
          setAlert(result.reason)
        }
      } catch (error) {
        clientLog.error('building_info.save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  return (
    <form.Subscribe
      selector={(state) => ({
        submitting: state.isSubmitting,
        kind: state.values.kind,
      })}
    >
      {({ submitting, kind }) => {
        const chosen = BUILDING_CONTACT_KINDS.find((value) => value === kind)
        const has = (detail: Parameters<typeof hasDetail>[1]) =>
          chosen !== undefined && hasDetail(chosen, detail)
        return (
          <FormFrame
            title={
              editing
                ? m.building_contact_edit_title()
                : m.building_contact_new_title()
            }
            saveLabel={
              editing ? m.building_save_changes() : m.building_save_contact()
            }
            submitting={submitting}
            onSubmit={() => void form.handleSubmit()}
            onClose={props.onClose}
          >
            <form.Field name="kind">
              {(field) => (
                <ChoiceField
                  field={field}
                  label={m.building_field_kind()}
                  stacked
                  choices={BUILDING_CONTACT_KINDS.map((value) => ({
                    value,
                    label: kindLabel[value](),
                  }))}
                />
              )}
            </form.Field>
            {chosen === undefined ? null : (
              <>
                <form.Field name="name">
                  {(field) => (
                    <TextField
                      field={field}
                      label={m.building_field_name()}
                      autoComplete="off"
                      fullWidth
                    />
                  )}
                </form.Field>
                {has('onCallPhone') ? (
                  <form.Field name="onCallPhone">
                    {(field) => (
                      <TextField
                        field={field}
                        label={m.building_field_on_call()}
                        type="tel"
                        autoComplete="off"
                        fullWidth
                      />
                    )}
                  </form.Field>
                ) : null}
                <form.Field name="phone">
                  {(field) => (
                    <TextField
                      field={field}
                      label={m.building_field_phone()}
                      type="tel"
                      autoComplete="off"
                      fullWidth
                    />
                  )}
                </form.Field>
                <form.Field name="email">
                  {(field) => (
                    <TextField
                      field={field}
                      label={m.building_field_email()}
                      type="email"
                      autoComplete="off"
                      fullWidth
                    />
                  )}
                </form.Field>
                <form.Field name="websiteUrl">
                  {(field) => (
                    <TextField
                      field={field}
                      label={m.building_field_website()}
                      type="url"
                      autoComplete="off"
                      fullWidth
                    />
                  )}
                </form.Field>
                {has('faultReportUrl') ? (
                  <form.Field name="faultReportUrl">
                    {(field) => (
                      <TextField
                        field={field}
                        label={m.building_field_fault_report()}
                        type="url"
                        autoComplete="off"
                        fullWidth
                      />
                    )}
                  </form.Field>
                ) : null}
              </>
            )}
            {alert === undefined ? null : <ReasonAlert reason={alert} />}
            {editing ? (
              <>
                <Button
                  color="error"
                  variant="outlined"
                  disabled={submitting}
                  onClick={() => {
                    setConfirming(true)
                  }}
                >
                  {m.building_delete_contact()}
                </Button>
                <DeleteContactDialog
                  open={confirming}
                  propertyId={props.propertyId}
                  contactId={editing.id}
                  name={editing.name ?? kindLabel[editing.kind]()}
                  onClose={() => {
                    setConfirming(false)
                  }}
                  onRemoved={props.onDone}
                />
              </>
            ) : null}
          </FormFrame>
        )
      }}
    </form.Subscribe>
  )
}
