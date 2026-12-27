## MODIFIED Requirements

### Requirement: The privacy notice names what the browser keeps on the device
The privacy notice's paragraph on cookies SHALL also say what Kotivalo keeps in the browser's own storage on the device. Two things are kept there and not sent to Kotivalo: the day the install card was dismissed ("The install card on the flats list") and the flat last chosen in the new entry form. A language chosen before signing in is kept until the user signs in or closes the tab, and the notice SHALL say that it is sent to Kotivalo with the sign-in. The notice SHALL say that the open demo keeps the chosen role in a cookie until the browser is closed, and that what is typed in the demo is not saved. It SHALL still say that there is no analytics or advertising.

#### Scenario: The notice names the device storage
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the cookies paragraph says the browser keeps the dismissed install card and the last chosen flat on the device, not sent to Kotivalo, that a language chosen before signing in is remembered until then and sent with the sign-in, and that there is no analytics or advertising

#### Scenario: The notice names the demo's cookie
- **WHEN** a visitor with Finnish as the language opens `/privacy`
- **THEN** the cookies paragraph says that the demo's cookie remembers the chosen role until the browser is closed, and that what is typed in the demo is not saved
