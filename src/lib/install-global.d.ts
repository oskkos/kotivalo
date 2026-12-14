// What the inline script in the document head keeps for the install store
// (src/lib/install-head-script.ts), and the install event TypeScript's DOM
// types don't have yet.

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

declare global {
  interface Window {
    __kotivaloInstall?: {
      event: BeforeInstallPromptEvent | null
      installed: boolean
    }
  }
  interface Navigator {
    /** Safari's own flag for a page opened from the home screen. */
    standalone?: boolean
  }
}
