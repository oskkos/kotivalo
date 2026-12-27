// Adding or editing a document (Design canvas: "Lisää dokumentti", "Muokkaa
// dokumenttia"): kind, for a lease its tenancy, the file (when adding),
// category, name and date (openspec: documents, "Adding a document", "Editing
// a document"). Adding sends the file with the fields as form data. A housing
// company paper's file is read when it is chosen and fills in the name, the
// date and an empty category (openspec: read-paper-on-file-choice).
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Alert from '@mui/material/Alert'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useEffect, useRef, useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { ChoiceField } from '#/components/form/ChoiceField'
import { FileField } from '#/components/form/FileField'
import {
  applyPaperSuggestion,
  leaveHousingCompany,
  takeBackReading,
  type PaperField,
} from '#/features/charge-invoice-reading/paper-prefill'
import { PaperStatusLine } from '#/features/charge-invoice-reading/PaperStatus'
import { followReading } from '#/features/charge-invoice-reading/pending-readings'
import {
  usePaperReading,
  type PaperOutcome,
} from '#/features/charge-invoice-reading/usePaperReading'
import { setReceiptReading } from '#/features/receipt-reading/functions'
import {
  readingChoice,
  readingField,
  readingTile,
} from '#/features/receipt-reading/reading-glow'
import { ReadingSwitch } from '#/features/receipt-reading/ReceiptCard'
import { TextField } from '#/components/form/TextField'
import { clientLog } from '#/lib/client-log'
import { parseFiDate, type IsoDate } from '#/lib/dates'
import { formatDate } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { ImageProblem } from '#/lib/resize-image'
import { m } from '#/paraglide/messages.js'
import type { DocumentCategory, DocumentKind } from '#/server/db/schema'
import type { DocumentDetails } from './document.repository.server'
import type { TenancyChoice } from './documents.server'
import { addDocument, updateDocument } from './functions'
import { HOUSING_COMPANY_PAGES } from '#/features/charge-invoice-reading/pages'
import {
  categoryLabel,
  DOCUMENT_CATEGORIES,
  DOCUMENT_KINDS,
  groupOf,
  kindLabel,
  type DocumentGroup,
} from './kinds'
import { takeHandedOver } from './handoff'
import { documentFields } from './schemas'
import { Page } from '#/components/Page'

interface Props {
  propertyId: string
  streetAddress: string
  tenancies: readonly TenancyChoice[]
  today: IsoDate
  /** Adding: the kind to start with, e.g. a lease from the Tenancy page. */
  defaultKind?: DocumentKind
  /** Adding: the category to start with, for a housing company paper. */
  defaultCategory?: DocumentCategory
  /** Adding: the tenancy to start with, one of `tenancies`. */
  defaultTenancyId?: string
  /** The document being edited; without it the form adds one. */
  editing?: DocumentDetails
  onClose: () => void
  /**
   * Adding: whether a charge invoice can be read for the flat, and the user's
   * choice (openspec: charge-invoice-reading). Without it the switch is not
   * shown.
   */
  chargeReading?: { offered: boolean; on: boolean }
  /** After saving: reload and show the document; an edit gives its group. */
  onSaved: (documentId: string, group?: DocumentGroup) => Promise<void>
}

type FieldName = 'file' | 'name' | 'date'

const FIELD_OF: Partial<Record<FieldReason, FieldName>> = {
  document_unsupported_type: 'file',
  document_too_large: 'file',
  document_unreadable: 'file',
  document_name_required: 'name',
  document_name_too_long: 'name',
  date_invalid: 'date',
}

const NO_TENANCY = ''

/** The file's name without its extension. */
function nameOf(file: File): string {
  return file.name.replace(/\.[^.]*$/, '')
}

function tenancyLabel(tenancy: TenancyChoice): string {
  const to = tenancy.validTo ? formatDate(tenancy.validTo) : ''
  return `${tenancy.tenantName} · ${formatDate(tenancy.validFrom)}–${to}`
}

export function DocumentForm(props: Props) {
  const editing = props.editing
  const [file, setFile] = useState<File>()
  // The name suggested from the chosen file, replaced while the user hasn't
  // typed their own.
  const [suggested, setSuggested] = useState('')
  const [reasons, setReasons] = useState<
    Partial<Record<FieldName, FieldReason>>
  >({})
  const [alert, setAlert] = useState<AlertReason>()
  // The user's choice to have charge invoices (and receipts) read, stored
  // when it changes: the server refuses a reading until it is.
  const [readOn, setReadOn] = useState(props.chargeReading?.on ?? true)
  const readOnRef = useRef(readOn)
  // The latest choice being stored; answers whether the server may read.
  const choiceStoredRef = useRef(Promise.resolve(true))
  const readOffered = !editing && props.chargeReading?.offered === true
  // Reading the paper. `changed` holds the fields the user has changed, so a
  // reading never overwrites them; `fromReading` the fields whose value is
  // a reading's, which a new file takes back; `programmaticRef` tells the
  // form's own writes from the user's.
  const changedRef = useRef(new Set<PaperField>())
  const [changed, setChanged] = useState<ReadonlySet<PaperField>>(
    () => new Set(),
  )
  const fromReadingRef = useRef<ReadonlySet<PaperField>>(new Set())
  const [fromReading, setFromReading] = useState<ReadonlySet<PaperField>>(
    () => new Set(),
  )
  const programmaticRef = useRef(false)
  const savedRef = useRef(false)
  const fileRef = useRef<File>(undefined)
  const updateFromReading = (next: ReadonlySet<PaperField>) => {
    fromReadingRef.current = next
    setFromReading(next)
  }
  const reading = usePaperReading({
    propertyId: props.propertyId,
    onOutcome: (outcome) => {
      applyOutcome(outcome)
    },
  })
  const clearReason = (name: FieldName) => {
    setReasons((current) => ({ ...current, [name]: undefined }))
  }
  // The current tenancy is first and preselected for a new lease.
  const currentTenancyId = props.tenancies.at(0)?.id
  const defaultTenancy =
    props.defaultTenancyId ?? currentTenancyId ?? NO_TENANCY

  const showReason = (reason: FieldReason | AlertReason) => {
    const field = FIELD_OF[reason as FieldReason]
    if (field) {
      setReasons({ [field]: reason as FieldReason })
    } else {
      setAlert(reason as AlertReason)
    }
  }

  const initialCategory: DocumentCategory | '' = editing
    ? (editing.category ?? '')
    : (props.defaultCategory ?? '')
  const form = useForm({
    defaultValues: {
      kind: editing?.kind ?? props.defaultKind ?? 'other',
      category: initialCategory,
      name: editing?.name ?? '',
      date: formatDate(editing?.date ?? props.today),
      tenancyId: editing ? (editing.tenancyId ?? NO_TENANCY) : defaultTenancy,
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setReasons({})
      const date = parseFiDate(value.date)
      if (date === undefined) {
        setReasons({ date: 'date_invalid' })
        return
      }
      const parsed = documentFields.safeParse({ ...value, date: value.date })
      if (!parsed.success) {
        const reason = parsed.error.issues[0]?.message as FieldReason
        const field = FIELD_OF[reason]
        if (field) {
          setReasons({ [field]: reason })
        }
        return
      }
      if (!editing && !file) {
        setReasons({ file: 'document_unsupported_type' })
        return
      }
      // The reading of the file is stored with the document when it has come,
      // and followed when it hasn't: saving doesn't wait for it.
      const stored =
        file && value.kind === 'housing_company' && readOffered && readOn
          ? { done: reading.outcomeOf(file), flying: reading.inFlight(file) }
          : undefined
      try {
        const fields = {
          propertyId: props.propertyId,
          kind: value.kind,
          category: value.kind === 'housing_company' ? value.category : '',
          name: value.name,
          date: value.date,
          tenancyId: value.kind === 'lease' ? value.tenancyId : '',
        }
        if (editing) {
          const result = await updateDocument({
            data: { ...fields, documentId: editing.id },
          })
          if (result.ok) {
            await props.onSaved(
              editing.id,
              groupOf({
                kind: value.kind,
                category: value.category === '' ? null : value.category,
              }),
            )
            return
          }
          showReason(result.reason)
          return
        }
        const data = new FormData()
        for (const [key, text] of Object.entries(fields)) {
          data.set(key, text)
        }
        if (file) {
          // The prepared file that was read, so that the server can tell that
          // its reading is of the file it stores.
          data.set('file', await reading.prepared(file))
        }
        if (stored?.done) {
          data.set('reading', stored.done.sealed)
        }
        const result = await addDocument({ data })
        if (result.ok) {
          savedRef.current = true
          if (stored?.flying) {
            followReading({
              propertyId: props.propertyId,
              documentId: result.documentId,
              reading: stored.flying,
            })
          }
          await props.onSaved(result.documentId)
          return
        }
        showReason(result.reason)
      } catch (error) {
        if (error instanceof ImageProblem) {
          setReasons({ file: `document_${error.problem}` })
          return
        }
        clientLog.error('document.save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  /** Runs the form's own writes, which are not the user's changes. */
  function programmatic(write: () => void) {
    programmaticRef.current = true
    try {
      write()
    } finally {
      programmaticRef.current = false
    }
  }

  /** The user changed a field: it is theirs now, and its mark goes. */
  const touched = (field: PaperField) => {
    if (programmaticRef.current) {
      return
    }
    changedRef.current.add(field)
    setChanged((current) =>
      current.has(field) ? current : new Set([...current, field]),
    )
    if (fromReadingRef.current.has(field)) {
      const next = new Set(fromReadingRef.current)
      next.delete(field)
      updateFromReading(next)
    }
  }

  /** Puts a reading into the fields the user hasn't changed. */
  function applyOutcome(outcome: PaperOutcome) {
    if (
      savedRef.current ||
      !readOnRef.current ||
      form.getFieldValue('kind') !== 'housing_company'
    ) {
      return
    }
    const { values, filled } = applyPaperSuggestion(
      form.state.values,
      changedRef.current,
      outcome.suggestion,
    )
    programmatic(() => {
      for (const field of filled) {
        form.setFieldValue(field, values[field])
      }
    })
    updateFromReading(new Set([...fromReadingRef.current, ...filled]))
  }

  /** Reads the chosen file, if the kind and the switch say it is read. */
  function readIfAsked(chosen: File) {
    if (
      readOffered &&
      readOnRef.current &&
      form.getFieldValue('kind') === 'housing_company'
    ) {
      reading.read(chosen, choiceStoredRef.current)
    }
  }

  /**
   * Takes a chosen file: the earlier file's reading is dropped, and the
   * fields it filled in that the user hasn't changed go back to what they are
   * without one. The name is suggested from the file while the user has not
   * typed one.
   */
  function chooseFile(chosen: File) {
    fileRef.current = chosen
    setFile(chosen)
    clearReason('file')
    dropReading()
    const current = form.getFieldValue('name')
    if (current === '' || current === suggested) {
      const next = nameOf(chosen)
      setSuggested(next)
      programmatic(() => {
        form.setFieldValue('name', next)
      })
    }
    readIfAsked(chosen)
  }

  /** Drops the reading and what it filled in, as its file is no longer the form's. */
  function dropReading() {
    reading.drop()
    if (fromReadingRef.current.size > 0) {
      const back = takeBackReading(
        form.state.values,
        fromReadingRef.current,
        props.today,
      )
      programmatic(() => {
        form.setFieldValue('name', back.name)
        form.setFieldValue('date', back.date)
        form.setFieldValue('category', back.category)
      })
      updateFromReading(new Set())
    }
  }

  /** Stores the choice after the ones made before it, and answers whether the server may read. */
  function storeChoice(on: boolean): Promise<boolean> {
    const stored: Promise<boolean> = choiceStoredRef.current.then(async () => {
      try {
        await setReceiptReading({ data: { on } })
        return on
      } catch (error) {
        clientLog.error('charge_invoice.setting_failed', {}, error)
        if (choiceStoredRef.current === stored) {
          readOnRef.current = false
          setReadOn(false)
          setAlert(failureReason(error))
        }
        return false
      }
    })
    choiceStoredRef.current = stored
    return stored
  }

  /** Turns reading off or on, for the account. */
  function turnReading(on: boolean) {
    readOnRef.current = on
    setReadOn(on)
    setAlert(undefined)
    const allowed = storeChoice(on)
    const chosen = fileRef.current
    if (!on) {
      // A reading in flight fills in nothing; one that came leaves its values.
      reading.drop()
    } else if (chosen && form.getFieldValue('kind') === 'housing_company') {
      const outcome = reading.outcomeOf(chosen)
      if (outcome) {
        reading.restore(chosen)
        applyOutcome(outcome)
      } else {
        reading.read(chosen, allowed)
      }
    }
  }

  /** The kind changed: the reading's category goes, or comes back. */
  function kindChanged(kind: string) {
    const chosen = fileRef.current
    if (kind === 'housing_company') {
      const outcome = chosen ? reading.outcomeOf(chosen) : undefined
      if (outcome) {
        applyOutcome(outcome)
      }
      return
    }
    const left = leaveHousingCompany(form.state.values, fromReadingRef.current)
    programmatic(() => {
      form.setFieldValue('category', left.values.category)
    })
    updateFromReading(left.fromReading)
  }

  // The file chosen on the entry form's receipt card, if the user came from
  // its link. It is read after mount, because only the browser has it: reading
  // it while rendering would make the browser's first render differ from the
  // server's.
  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps, @eslint-react/set-state-in-effect, @eslint-react/exhaustive-deps -- once, when the form opens */
  useEffect(() => {
    if (editing) {
      return
    }
    const handed = takeHandedOver(props.propertyId)
    if (handed) {
      chooseFile(handed)
    }
  }, [])
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps, @eslint-react/set-state-in-effect, @eslint-react/exhaustive-deps */

  const kind = useSelector(form.store, (s) => s.values.kind)
  const category = useSelector(form.store, (s) => s.values.category)
  const submitting = useSelector(form.store, (s) => s.isSubmitting)
  /** The reading in flight may fill the field in. */
  const glowing = (field: PaperField) =>
    reading.status.name === 'reading' &&
    kind === 'housing_company' &&
    !changed.has(field)
  /** A field filled in from the paper says so until the user changes it. */
  const marked = (field: PaperField) =>
    kind === 'housing_company' && fromReading.has(field)
      ? m.charge_invoice_mark()
      : undefined

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="document-form-title"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton aria-label={m.documents_close()} onClick={props.onClose}>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6 L18 18 M18 6 L6 18" />
          </svg>
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography
            id="document-form-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18 }}
          >
            {editing ? m.documents_edit_title() : m.documents_new()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {props.streetAddress}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 1.75, px: 2.5, pt: 1, pb: 2.5 }}
      >
        <form.Field
          name="kind"
          listeners={{
            onChange: ({ value }) => {
              kindChanged(value)
            },
          }}
        >
          {(field) => (
            <ChoiceField
              field={field}
              label={m.documents_kind()}
              wrap
              choices={DOCUMENT_KINDS.map((value) => ({
                value,
                label: kindLabel[value](),
              }))}
            />
          )}
        </form.Field>
        {kind === 'lease' ? (
          <Alert severity="warning">{m.documents_lease_warning()}</Alert>
        ) : (
          <Alert severity="info">{m.documents_visibility_note()}</Alert>
        )}
        {kind === 'lease' && props.tenancies.length > 0 ? (
          <form.Field name="tenancyId">
            {(field) => (
              <ChoiceField
                field={field}
                label={m.documents_tenancy()}
                stacked
                choices={[
                  ...props.tenancies.map((tenancy) => ({
                    value: tenancy.id,
                    label: tenancyLabel(tenancy),
                  })),
                  { value: NO_TENANCY, label: m.documents_no_tenancy() },
                ]}
              />
            )}
          </form.Field>
        ) : null}
        {readOffered && kind === 'housing_company' ? (
          <Stack sx={{ gap: 0.25 }}>
            <ReadingSwitch
              label={m.charge_invoice_switch()}
              on={readOn}
              disabled={submitting}
              onChange={turnReading}
            />
            <Typography variant="body2" color="text.secondary">
              {m.charge_invoice_switch_pages({
                pages: String(HOUSING_COMPANY_PAGES),
              })}
            </Typography>
            {readOn && category === '' ? (
              <Typography variant="body2" color="text.secondary">
                {m.documents_category_fill()}
              </Typography>
            ) : null}
          </Stack>
        ) : null}
        {editing ? null : (
          <Stack sx={{ gap: 0.75 }}>
            <FileField
              title={m.documents_file()}
              file={file}
              reason={reasons.file}
              submitting={submitting}
              onChoose={chooseFile}
              onRemove={() => {
                fileRef.current = undefined
                setFile(undefined)
                dropReading()
              }}
              fileSx={
                reading.status.name === 'reading' ? readingTile : undefined
              }
              labels={{
                attach: m.documents_attach(),
                hint: m.documents_attach_hint(),
                saving: m.documents_saving(),
                remove: m.documents_remove_file(),
                replace: m.documents_attach(),
              }}
            />
            {readOffered && kind === 'housing_company' && readOn ? (
              <PaperStatusLine
                status={reading.status}
                disabled={submitting}
                onRead={
                  file &&
                  (reading.status.name === 'idle' ||
                    reading.status.name === 'failed')
                    ? () => {
                        reading.read(file, choiceStoredRef.current)
                      }
                    : undefined
                }
              />
            ) : null}
          </Stack>
        )}
        {kind === 'housing_company' ? (
          <form.Field
            name="category"
            listeners={{
              onChange: () => {
                touched('category')
              },
            }}
          >
            {(field) => (
              <ChoiceField
                field={field}
                label={m.documents_category()}
                wrap
                hint={marked('category')}
                chosenSx={glowing('category') ? readingChoice : undefined}
                choices={[
                  { value: '', label: m.documents_category_none() },
                  ...DOCUMENT_CATEGORIES.map((value) => ({
                    value,
                    label: categoryLabel[value](),
                  })),
                ]}
              />
            )}
          </form.Field>
        ) : null}
        <form.Field
          name="name"
          validators={{ onChange: documentFields.shape.name }}
          listeners={{
            onChange: () => {
              clearReason('name')
              touched('name')
            },
          }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={reasons.name}
              label={m.documents_name()}
              hint={marked('name')}
              sx={glowing('name') ? readingField : undefined}
            />
          )}
        </form.Field>
        <form.Field
          name="date"
          listeners={{
            onChange: () => {
              clearReason('date')
              touched('date')
            },
          }}
        >
          {(field) => (
            <TextField
              field={field}
              reason={reasons.date}
              label={m.documents_date()}
              placeholder={m.date_placeholder()}
              hint={marked('date')}
              sx={glowing('date') ? readingField : undefined}
            />
          )}
        </form.Field>
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
      </Stack>
      <Stack
        component="footer"
        sx={{
          position: 'sticky',
          bottom: 0,
          // Above the text fields' labels, which MUI lifts to 1.
          zIndex: 2,
          px: 2.5,
          pt: 1.5,
          pb: 3.5,
          bgcolor: 'background.default',
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Button
          type="submit"
          variant="contained"
          disabled={submitting}
          sx={{ minHeight: 56, borderRadius: 999, fontSize: 17 }}
        >
          {submitting ? m.documents_saving() : m.documents_save()}
        </Button>
      </Stack>
    </Page>
  )
}
