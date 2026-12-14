## ADDED Requirements

### Requirement: The privacy notice names what the browser keeps on the device
The privacy notice's paragraph on cookies SHALL also say what Kotivalo keeps in the browser's own storage on the device, and that none of it is sent to Kotivalo: the day the install card was dismissed ("The install card on the flats list") and the flat last chosen in the new entry form. It SHALL still say that there is no analytics or advertising.

#### Scenario: The notice names the device storage
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the cookies paragraph says the browser keeps the dismissed install card and the last chosen flat on the device, not sent to Kotivalo, and that there is no analytics or advertising
