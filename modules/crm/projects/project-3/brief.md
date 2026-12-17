# CRM module · Project 3: Quotations

**Time:** about 3 hours, with AI assistance.

**Problem:** At Acme Furniture, deals are marked Won before the customer agrees to a price, and prices change after the customer has seen them.

## Must have
| ID | Requirement | Example |
|---|---|---|
| QT-01 | A deal has a customer and an expected amount. | Mr Hasan, sofa set, ৳ 80,000 |
| QT-02 | Make a quotation for a deal: products, quantities, prices and a total. | Sofa ৳ 60,000 + 2 cushions × ৳ 1,500 = ৳ 63,000 |
| QT-03 | A quotation is Draft until sent. A sent one cannot change; make a new one. | Second quotation, smaller sofa, ৳ 48,000 |
| QT-04 | Accepting a quotation makes the deal Won and cancels the others. | Mr Hasan accepts the ৳ 48,000 one |
| QT-05 | A deal cannot be marked Won by hand; it can be marked Lost with a reason. | Lost, "Bought elsewhere" |
| QT-06 | Show the deals won this month and their total. | December: 7 deals, ৳ 4,20,000 |

## Check these
| ID | Case | Expected |
|---|---|---|
| QT-C1 | Quotation with quantity 0 | Refused (422) |
| QT-C2 | Changing a sent quotation | Refused (409) |
| QT-C3 | Accepting a second quotation on a Won deal | Refused (409) |
| QT-C4 | Marking a deal Won directly | Refused (409) |

## Not needed
Invoices, payments, delivery, stock, discounts, taxes.

## Deliverables
The documents in `aidlc-docs/` (see the starter's `GUIDE.md`), working code with tests, and a filled-in `README.md`.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
