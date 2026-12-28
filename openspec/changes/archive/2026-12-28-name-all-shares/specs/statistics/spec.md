## MODIFIED Requirements

### Requirement: Choosing whose statistics
The page SHALL have the *Kenen luvut* selector of the year summary ("Choosing whose figures") when someone other than the user has had a share above 0 in a covered flat the user has access to, since January nine years before the current year. Its sheet SHALL list *Oma osuutesi* (the default), every such person and *Kaikkien osuudet (100 %)*, each with the number of covered flats in which they have had a share in that time. Everyone with access to a flat SHALL be able to choose, members with a 0 % share included.

The choice SHALL be in the URL, `?person=<user id>` or `?person=whole`, and be kept when the view or the flat changes. A `person` who is no owner of any of these flats SHALL show the own share. When the chosen person has had no share in any of the flats, the page SHALL say so, show no figures and keep the selector.

#### Scenario: A co-owner's share and the whole flats
- **WHEN** Annika and Jussi own 5000 basis points each of `Kuusikuja 3 B 12`, a month's rent of 89000 cents is its only record, and Annika chooses *Kaikkien osuudet (100 %)*
- **THEN** the net result changes from `445,00 €` to `890,00 €`, and the URL has `person=whole`

#### Scenario: A member looks at the owner's figures
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` with a 0 % share, opens `/statistics`, and Annika's Plus covers the flat
- **THEN** the page says that she has had no share in the flats, and choosing Annika shows Annika's figures

#### Scenario: No selector for a sole owner's statistics
- **WHEN** Annika alone has owned all her flats
- **THEN** the statistics page has no *Kenen luvut* selector

#### Scenario: An unknown person in the statistics URL
- **WHEN** Annika opens `/statistics?person=someone-else`, and that id has no share in her flats
- **THEN** the page shows her own share

#### Scenario: A flat the user can't see is not in a co-owner's figures
- **WHEN** Jussi also owns `Pyynikintie 5 A 3`, which Annika has no access to, and Annika chooses Jussi
- **THEN** the figures count only the flats Annika has access to, and the sheet's count for Jussi leaves `Pyynikintie 5 A 3` out
