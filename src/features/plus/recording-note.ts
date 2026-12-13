// The line a page shows in place of its add button when the user can't record
// on the flat (openspec: sharing, "What a member with recording rights may
// do"; plus, "Read-only and covered flats in the app"). Pure.
import { m } from '#/paraglide/messages.js'

/** What a view tells about the user's standing on the flat. */
export interface RecordingStanding {
  role: 'owner' | 'member'
  /** A member with recording rights. */
  recording: boolean
  canRecord: boolean
}

/** A member the owners haven't given recording rights. */
export function lacksRecordingRight(view: RecordingStanding): boolean {
  return view.role === 'member' && !view.recording
}

/**
 * Why the user can't record on the flat, as a sentence for the page; null
 * when they can. A member without the right is told an owner can give it;
 * anyone else, owner or member, is told the flat is read-only.
 */
export function recordingNote(view: RecordingStanding): string | null {
  if (view.canRecord) {
    return null
  }
  return lacksRecordingRight(view)
    ? m.member_no_recording_note()
    : m.plus_page_read_only()
}
