import Box from '@mui/material/Box'
import { m } from '#/paraglide/messages.js'

// Tells staging from production, and which build is there (spec: "The staging
// band names the build"). Production and local runs show nothing.
export function StagingBand({
  deployment,
}: {
  /** Undefined when the root route's data could not be loaded. */
  deployment: { environment: string; build: string } | undefined
}) {
  if (deployment?.environment !== 'staging') {
    return null
  }
  return (
    <Box
      component="aside"
      sx={{
        px: 2,
        py: 0.25,
        bgcolor: 'tint.yellow',
        color: 'text.primary',
        typography: 'caption',
        textAlign: 'center',
        overflowWrap: 'anywhere',
      }}
    >
      {m.staging_band({ build: deployment.build })}
    </Box>
  )
}
