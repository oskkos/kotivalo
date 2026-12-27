## ADDED Requirements

### Requirement: A read paper beside its file on wide screens
In a window 1200 px or wider, the details of a housing company paper whose reading is shown on its card (charge-invoice-reading, "The charge invoice card") SHALL be shown without the list of documents: the file on the left, and on the right the reading, the document's facts and its actions. The close button SHALL return to the documents page. In a narrower window the details SHALL be as for any document.

#### Scenario: Checking a charge invoice against its file
- **WHEN** Annika opens a read charge invoice in a window of 1280 × 800 px
- **THEN** the file is on the left and the card with the reading on the right, the list of documents is not shown, and the page does not scroll sideways

#### Scenario: Closing a read paper
- **WHEN** Annika closes that document
- **THEN** the documents page opens with the list
