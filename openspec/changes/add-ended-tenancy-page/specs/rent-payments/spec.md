## MODIFIED Requirements

### Requirement: The month's rent payments page
Everyone with access to a flat SHALL be able to open a month's payments page for a tenancy from the rent card on the details page and from the rent payments page. It SHALL show the month, the tenant, the due date, the status, the expected rent, the total paid and the amount missing, and the payments with their amount, payment date and who recorded them. When the tenancy has fees or a one-off rent in the month, the page SHALL show the expected rent's breakdown: the rent and each fee with its amount, a per-occupant fee with the occupants and the amount per occupant, a one-off rent with the words *Poikkeava kuukausi*, the usual rent and its note, and a link to the tenancy's page ("The page of another tenancy"). Owners SHALL see *Poikkeava vuokra tälle kuukaudelle*, which opens the one-off rent form for the month ("A one-off rent for a month") and returns to this page; when the month has a one-off rent, its row SHALL open its form instead. Owners SHALL see "Lisää maksu" and a delete button on each payment; members SHALL NOT, nor the one-off rent's buttons. The payment form SHALL default to the amount missing of the expected rent with the fees, and say that the rent and the fees are recorded as one payment.

#### Scenario: The month's payments
- **WHEN** November has a payment of 50000 cents on `2026-11-04` recorded by Annika, and Jussi opens the month's payments page
- **THEN** it shows "Marraskuun vuokra", `Aino Koski`, the due date `5.11.2026`, "Osittain maksettu", the rent `890,00 €`, paid `500,00 €`, missing `390,00 €`, and the payment `500,00 €` paid `4.11.2026` recorded by Annika

#### Scenario: A member sees the payments but can't change them
- **WHEN** Jussi, a member of the flat, opens a month's payments page
- **THEN** he sees the payments, no button to add or delete them and no button to set a one-off rent

#### Scenario: The breakdown of the rent and the fees
- **WHEN** `Aino Koski`'s rent is 89000 cents, she has two occupants, a water fee of 2200 cents per occupant and a parking fee of 1500 cents, November has a payment of 50000 cents, and Annika opens November's payments page
- **THEN** it shows the expected `949,00 €`, paid `500,00 €`, missing `449,00 €`, and the breakdown: rent `890,00 €`, `Vesimaksu` "2 × 22,00 €" `44,00 €` and `Autopaikka` `15,00 €`

#### Scenario: The rent and the fees as one payment
- **WHEN** November has no payments, and Annika chooses "Merkitse maksetuksi" for November with the same rent and fees
- **THEN** the amount shows `949,00`, and saving it makes November "Maksettu"

#### Scenario: A discount set from the month's payments page
- **WHEN** `Aino Koski`'s rent is 89000 cents, December 2026 has no payments, and Annika opens December's payments page, selects *Poikkeava vuokra tälle kuukaudelle* and sets `600` with the note `Remontti`
- **THEN** December's payments page opens again with the expected `600,00 €`, the rent `600,00 €` with "Poikkeava kuukausi", "tavallisesti 890,00 €" and `Remontti`, and "Merkitse maksetuksi" offers `600,00`

#### Scenario: The link to an ended tenancy
- **WHEN** `Aino Koski`'s tenancy with a water fee ended on `2026-12-31`, `Mikko Lehtinen`'s runs from `2027-01-01`, and Annika selects the link to the tenancy on `Aino Koski`'s payments page of December 2026
- **THEN** `Aino Koski`'s own page opens
