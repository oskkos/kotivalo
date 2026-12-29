// The tenants on the new tenant form and the correction form (openspec:
// tenancies, "The tenants of a tenancy"): each tenant's name and contact
// details, with buttons to add one and to remove one.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { AnyFieldApi } from '@tanstack/react-form'
import { useRef, type ReactNode } from 'react'
import { TextField } from '#/components/form/TextField'
import { MAX_TENANTS, type Tenant } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'

/** A tenant's fields as typed: an empty text where nothing is given. */
export interface TypedTenant {
  firstName: string
  lastName: string
  phone: string
  email: string
}

export const EMPTY_TENANT: TypedTenant = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
}

/** A stored tenant as the form's fields show it. */
export function typedTenant(tenant: Tenant): TypedTenant {
  return {
    firstName: tenant.firstName,
    lastName: tenant.lastName ?? '',
    phone: tenant.phone ?? '',
    email: tenant.email ?? '',
  }
}

const pair = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 1.25,
} as const

interface Props {
  count: number
  /** Correcting: says when not to remove a tenant, while there are several. */
  correcting: boolean
  /** Binds one field of a tenant to the form. */
  renderField: (
    index: number,
    name: keyof TypedTenant,
    children: (field: AnyFieldApi) => ReactNode,
  ) => ReactNode
  onAdd: () => void
  onRemove: (index: number) => void
  disabled: boolean
}

export function TenantFields(props: Props) {
  const { count, renderField } = props
  // The tenant just added, whose first field takes the focus.
  const addedRef = useRef<number>(undefined)
  const several = count > 1

  return (
    <Stack sx={{ gap: 2.25 }}>
      {Array.from({ length: count }, (_, index) => {
        const id = `tenant-${String(index)}-title`
        const number = String(index + 1)
        return (
          <Stack
            key={index}
            role="group"
            aria-labelledby={id}
            sx={{ gap: 1.25 }}
          >
            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between' }}
            >
              <Typography
                id={id}
                variant="h4"
                component="h2"
                sx={{ fontWeight: 900 }}
              >
                {several
                  ? m.tenancy_form_tenant_number({ number })
                  : m.tenancy_form_tenant()}
              </Typography>
              {several ? (
                <Button
                  size="small"
                  aria-label={m.tenancy_form_remove_tenant({ number })}
                  disabled={props.disabled}
                  onClick={() => {
                    props.onRemove(index)
                  }}
                  sx={{ minHeight: 44 }}
                >
                  {m.tenancy_remove_confirm()}
                </Button>
              ) : null}
            </Stack>
            <Box sx={pair}>
              {renderField(index, 'firstName', (field) => (
                <TextField
                  field={field}
                  label={m.tenancy_form_first_name()}
                  autoComplete="off"
                  inputRef={(input: HTMLInputElement | null) => {
                    if (input && addedRef.current === index) {
                      addedRef.current = undefined
                      input.focus()
                    }
                  }}
                />
              ))}
              {renderField(index, 'lastName', (field) => (
                <TextField
                  field={field}
                  label={m.tenancy_form_last_name()}
                  autoComplete="off"
                />
              ))}
            </Box>
            <Box sx={pair}>
              {renderField(index, 'phone', (field) => (
                <TextField
                  field={field}
                  label={m.tenancy_form_phone()}
                  type="tel"
                  autoComplete="off"
                />
              ))}
              {renderField(index, 'email', (field) => (
                <TextField
                  field={field}
                  label={m.tenancy_form_email()}
                  type="email"
                  autoComplete="off"
                />
              ))}
            </Box>
          </Stack>
        )
      })}
      <Typography variant="body2" color="text.secondary">
        {m.tenancy_form_contact_note()}
      </Typography>
      {props.correcting && several ? (
        <Typography variant="body2" color="text.secondary">
          {m.tenancy_form_remove_tenant_note()}
        </Typography>
      ) : null}
      {count < MAX_TENANTS ? (
        <Button
          variant="outlined"
          disabled={props.disabled}
          onClick={() => {
            addedRef.current = count
            props.onAdd()
          }}
          sx={{ minHeight: 44 }}
        >
          {several
            ? m.tenancy_form_add_another_tenant()
            : m.tenancy_form_add_second_tenant()}
        </Button>
      ) : null}
    </Stack>
  )
}
