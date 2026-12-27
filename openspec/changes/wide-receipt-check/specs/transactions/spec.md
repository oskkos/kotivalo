## ADDED Requirements

### Requirement: The receipt beside the entry form on wide screens
In a window 1200 px or wider, the form for a new or an edited entry SHALL show the entry's receipt on the left of its fields once there is one: the file the user chose, or the stored receipt of an edited entry. An image SHALL open full screen, and a PDF SHALL be shown in the browser's own viewer inside the page with a button that opens it in a tab of its own. What the user has filled in SHALL stay when the receipt is chosen, changed or removed. Without a receipt, and in a narrower window, the form SHALL be one column without the picture.

#### Scenario: Checking an entry against its receipt
- **WHEN** Annika chooses a photo of a receipt in a new entry in a window of 1280 × 800 px
- **THEN** the photo is shown on the left of the fields, the amount she had typed is still there, and the page does not scroll sideways

#### Scenario: Removing the receipt from the form
- **WHEN** Annika removes the photo in that form
- **THEN** the picture disappears and the fields keep what she had typed

#### Scenario: The entry form on a phone
- **WHEN** Annika chooses a photo of a receipt in a new entry in a window of 390 × 844 px
- **THEN** the form shows the file's name and no picture
