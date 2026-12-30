# Five Year Ledger

A private spending and investing ledger. It is a static page with no build step, no dependencies and no network calls.

**No personal data belongs in this repository.** The page is public, but it holds only code and invented sample data. A real ledger lives in the browser's local storage, encrypted with AES-GCM using a key derived from the passcode (PBKDF2, 600,000 rounds).

## Files

| File | Holds |
|---|---|
| `js/calc.js` | All the math, with no browser code, so a server can reuse it |
| `js/vault.js` | Encryption and local storage |
| `js/chart.js` | Line charts |
| `js/sample.js` | Invented demo data |
| `js/app.js` | Screens and forms |

## Rules the math follows

- Net savings is what was earned, minus spent, minus invested from earnings.
- Money moved from savings into an account changes neither income nor net savings.
- Multi-year averages include a month only once it is over, and skip blanks.

## Run it locally

    python3 -m http.server 8000

## Next

A home server version (Raspberry Pi) that stores the ledger itself and holds bank connection keys. Keys must never be put in this static version.
