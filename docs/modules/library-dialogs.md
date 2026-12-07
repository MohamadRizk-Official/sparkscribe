# Library dialogs (`src/library/dialogs.js`)

Small dialogs shared by My Library and the recording page: rename, confirm, delete confirmation, course picker, "add
recordings to a course" and the toast. All are built on the native `<dialog>` element, so focus handling, Esc and the
backdrop come from the browser; on phones CSS shows them as bottom sheets. No test covers this file (it needs a DOM).

## `makeDialog(className, html, onClose)`
Creates a `<dialog class="confirm sheet …">`, appends it to `document.body`, opens it with `showModal()` and returns
`{ dlg, dismiss }`.
- `dismiss()` is the only way the dialog goes away. Cancel buttons, Esc (`cancel` event, default prevented), the
  `close` event and a click on the backdrop (`e.target === dlg`) all call it.
- It is idempotent: a `closed` flag makes sure `onClose` runs **exactly once**, so nothing depends on the
  asynchronous `close` event, which a background tab may deliver late.
- The element is removed 200 ms after dismissal, leaving time for the CSS exit transition.

## Prompts and confirmations
| function | resolves with |
|---|---|
| `promptDialog({ title, label, value, confirmLabel, maxLength, placeholder, submit })` | the trimmed text, or `null` when cancelled |
| `confirmDialog({ title, bodyHtml, confirmLabel, danger })` | `true` only when the confirm button was pressed, else `false` |
| `confirmDeleteRecordings(count, title)` | the same as `confirmDialog`, with the delete wording filled in |

- `promptDialog` ignores an empty (after trim) value. If you pass `submit(value)` it runs before the dialog closes:
  the confirm button is disabled while it runs, and a thrown error is shown inline (`.dlg-err`, `role="alert"`)
  instead of closing, so a failed rename can be retried without retyping. Default `maxLength` is 300.
- `confirmDialog` focuses **Cancel**, not the confirm button, so Enter never confirms a destructive action by accident.
  `danger: true` styles the confirm button as `btn-danger`. `title` and `confirmLabel` are escaped with `esc()`;
  `bodyHtml` is inserted as HTML, so callers must escape anything user-supplied (the delete dialog does).
- `confirmDeleteRecordings` names the recording (“title”) for one item or "N recordings" for several, and lists what
  goes with it: transcript and speaker names, summaries/notes/insights, Ask answers, everything made in Create, and its
  place in folders. It also says the on-device audio copy is deleted and that deleting does not return used
  transcription time. Folders (courses) themselves are never deleted by it.

## `folderPicker({ ids, currentIds, onChange })`
Course membership for one or several recordings. Folders are called **courses** in the UI.
- One recording: checkboxes show where it is now (`currentIds`) and toggle membership with `addToFolder` /
  `removeFromFolder`.
- Several recordings: nothing starts ticked; ticking a course adds all of them to it.
- A checkbox is disabled while its request runs; on failure it flips back and the message appears inline.
- A "New course name" form (max 80 chars) creates the folder, adds the recordings to it, ticks it and re-sorts the list
  with `localeCompare`.
- `onChange(memberIds)` is called once, when the dialog closes, and only if something actually changed.

## `addRecordingsDialog({ folderId, folderName, listAll, memberIds })`
Used from inside a course. Shows one searchable list of the whole library (title filter, case-insensitive).
- Recordings already in the course appear ticked and disabled ("In this course"), so nothing is added twice.
- The button text follows the selection ("Add 3 recordings") and stays disabled at zero.
- Resolves with the number added (`0` when cancelled or when the add failed). It never removes anything; removing stays
  a deliberate per-recording action.
- `listAll()` and `memberIds()` are injected by the caller and run in parallel; a failure of either shows an inline error.

## `toast(msg, ms = 2200)`
One shared `div.toast` (`role="status"`) is created lazily and reused: a new toast replaces the text and restarts the
timer, so toasts never stack.
