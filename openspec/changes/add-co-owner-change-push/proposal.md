## Why

Co-owners and members of a shared flat find out about each other's work only by opening the flat: an entry, a rent payment or a new tenant recorded by someone else goes unnoticed until then. Push reminders (#193) and the change history (#197) are in place, so Kotivalo Plus can now tell the others within seconds that something changed, and open the change history on a tap (#198).

## What Changes

- When someone records a change on a flat Plus covers (every change the change history records), everyone else with access to it (0 % members included, the actor and anyone who has archived the flat left out) whose change notifications are on gets a push notification on each of their devices with push on, sent from the request that made the change after its response (`waitUntil`).
- One new switch per user in the account page's _Ilmoitukset_ section, _Ilmoita, kun joku muu muuttaa asunnon tietoja_ (Finnish wording settled with the term bank), **on by default**. It only takes effect on a device that has push on, so after the deploy every device that already has push reminders on also gets change notifications, until its user turns the new switch off.
- The device switch _Muistutukset tähän laitteeseen_ becomes _Ilmoitukset tähän laitteeseen_: one subscription per device carries both reminders and change notifications. Its help text now says that the lock screen can also show the name of the person who made a change.
- The notification shows the change history's text for the kind as its title (e.g. _Kirjaus lisätty_) and the actor's name and the flat's address as its body (_Matti · Koivupolku 5 A 12_), in the recipient's language. It shows no amounts and no tenant names. A tap opens the flat's change history page.
- Grouping: a notification tag per flat and actor. A change sounds when the same person made no other change on the flat in the 10 minutes before it. Further changes update the same notification silently, with the number of changes in the session, counted from the change history (_Matti teki 12 muutosta_ · address).
- At most a fixed number of push messages per change (10), because the encryption runs in the saving request's own CPU time (10 ms on the Free plan). A device whose push service says it is gone is deleted, as in the reminder run.
- The Kotivalo Plus card lists change notifications among what Plus includes, and the section's Plus note covers them.
- The privacy notice and the record of processing say that a co-owner's or member's display name can appear on the others' lock screens, and the user guide's reminders page covers the new switch and the renamed device switch.

## Capabilities

### New Capabilities
- `change-notifications`: the per-user switch, who gets a change notification, what it shows and where it leads, grouping by flat and actor, the limits of sending from the saving request, and the logging.

### Modified Capabilities
- `reminders`: the device switch is renamed _Ilmoitukset tähän laitteeseen_ and its help text names the change notifications, and the _Ilmoitukset_ section's Plus note covers change notifications. Every requirement and scenario that names the switch changes with it.
- `plus`: the Kotivalo Plus card lists change notifications among what Plus includes.
- `privacy`: the privacy notice's list of collected data names the change notifications setting, and its push service recipient says that a change notification shows the actor's display name to the others with access to the flat, also on their lock screens.

## Impact

- **Schema:** one column, `user.change_notifications` (boolean, default `true`, a Better Auth additional field like `reminder_emails`), with its migration. No new table: grouping reads `property_changes`, and the recipients come from `property_access`, `user` and `push_subscriptions`. An index on `property_changes (property_id, actor_id, created_at)` if the group read needs one.
- **Platform:** the request context gains `afterResponse(promise)`, over `waitUntil` from `cloudflare:workers`, so a feature can send after the response without reaching for Cloudflare.
- **Code:** a new feature folder, `features/change-notifications/` (recipients, the pure payload and grouping, the sender, the setting's server functions, the switch). `recordChange` gets a required notifier in its deps, so every feature that records changes also notifies. `public/sw.js` honours a `renotify` field in the payload. `ReminderSection.tsx` gets the new switch and the renamed device switch.
- **UI:** the account page's _Ilmoitukset_ section only. There is no Design canvas screen for it; it follows the section built in #84 and #193.
- **Messages:** the switch's label and help, the grouped title, and the renamed device switch, in fi, sv and en, with the term bank checked through the `translate` skill.
- **Docs:** the privacy notice (`PRIVACY_DATE`), `docs/privacy/record-of-processing.md`, the user guide's reminders page in three languages, `docs/agents/current-state.md`. No `TERMS_VERSION` bump, since no new subprocessor is added: the push services already carry reminders.
- **Free plan:** CPU and subrequests in the saving request. The send is capped at 10 messages, and a task measures it against the heaviest save.
