# Five Year Ledger

A private spending and investing ledger. It is a static page with no build step, no dependencies. The only outside address it can contact is SimpleFIN, for read-only bank data, and only after you connect it.

**No personal data belongs in this repository.** The page is public, but it holds only code and invented sample data. A real ledger lives in the browser's local storage, encrypted with AES-GCM using a key derived from the passcode (PBKDF2, 600,000 rounds).

## Files

| File | Holds |
|---|---|
| `js/calc.js` | All the math, with no browser code, so a server can reuse it |
| `js/vault.js` | Encryption and local storage |
| `js/bank.js` | Read-only bank sync through SimpleFIN |
| `js/chart.js` | Line charts |
| `js/sample.js` | Invented demo data |
| `js/app.js` | Screens and forms |
| `preview/` | Spreadsheet-style view planned for the Pi, with invented numbers |

## Rules the math follows

- Net savings is what was earned, minus spent, minus invested from earnings.
- Money moved from savings into an account changes neither income nor net savings.
- Multi-year averages include a month only once it is over, and skip blanks.

## Run it locally

    python3 -m http.server 8000

## Next

A home server version (Raspberry Pi) that stores the ledger itself and holds bank connection keys. Bank keys must never be committed here. In this version the SimpleFIN key lives only inside the encrypted ledger.
