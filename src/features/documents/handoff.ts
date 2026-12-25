// A file handed from the entry form's receipt card to the new document page
// (openspec: receipt-reading, "A housing charge invoice on the entry form";
// charge-invoice-reading design decision 13): the card's link puts the chosen
// file here, and the add form takes it once when it opens. The browser keeps
// it in memory only, so a reload loses it and the form opens without a file,
// as it does without the handoff. A `File` is not put in the history state:
// whether it survives `history.pushState` differs between browsers.
const handedOver = new Map<string, File>()

/** Keeps `file` for the new document page of the flat. */
export function handOver(propertyId: string, file: File): void {
  handedOver.set(propertyId, file)
}

/** The file handed over for the flat, once: a second call has none. */
export function takeHandedOver(propertyId: string): File | undefined {
  const file = handedOver.get(propertyId)
  handedOver.delete(propertyId)
  return file
}
