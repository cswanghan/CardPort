<h1 align="center"><img src="docs/banner.svg" width="100%" alt="CardPort — A cleaner address book for your next phone"></h1>

[![CI](https://github.com/cswanghan/CardPort/actions/workflows/ci.yml/badge.svg)](https://github.com/cswanghan/CardPort/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-123f38)](LICENSE)
[简体中文](README.md)

**Check what will make it to your new phone before importing a contact file.** CardPort reads a VCF from iPhone or Android, decodes legacy text, flags shared phone numbers and email addresses, and writes the convertible cards to a new UTF-8 vCard 3.0 file. Everything runs on your device.

Two coworkers can share a switchboard number. CardPort highlights that match and keeps both people. If a card cannot be converted reliably, the report gives its record number and reason so you can recover it from the original.

[Download the source ZIP with the offline app](https://github.com/cswanghan/CardPort/archive/refs/heads/main.zip) · [Six synthetic contacts](examples/contacts.vcf) · [CLI](#cli)

## Try the sample

Unzip the download, open **`CardPort.html`** in a browser and click **Try six sample cards**. You can explore the whole workflow without your address book.

- **5 ready.** The first contact’s Quoted-Printable name decodes to 林晓雨.
- **2 with shared details.** Records 2 and 3 use different punctuation for the same office number. Both are included in the five ready cards.
- **1 on hold.** Record 6 uses vCard 4.0, which is currently unsupported. The report identifies the record and the reason.

<details>
<summary>See the shared-details filter in action</summary>

![Two sample contacts share an office phone number, while the export button still offers all five ready cards](docs/review-en.png)

</details>

## Move a contact file

1. **Export and back up the original.** In [Contacts on iPhone](https://support.apple.com/guide/iphone/iph075ddebf2/ios), touch and hold a list, then export the fields you need. On Android, [export to VCF in Google Contacts](https://support.google.com/contacts/answer/7199294?co=GENIE.Platform%3DAndroid&hl=en).
2. **Choose the destination.** Select **iPhone / iCloud** or **Android**, then choose or drop one file. For an oversized or unsupported photo, clear **Keep embedded photos** to recheck the original.
3. **Review warnings and held cards.** Search by name, number or email. **Search, filters and pagination only change the preview. Export includes every ready card.** Download `CardPort-report.json` and export `CardPort-icloud.vcf` or `CardPort-android.vcf`.
4. **Check the destination account and import the new file.** Follow the instructions for [iPhone](https://support.apple.com/guide/iphone/iph356499f31/ios), [iCloud.com](https://support.apple.com/guide/icloud/mmfba748b2/icloud) or [Google Contacts on Android](https://support.google.com/contacts/answer/15147365?co=GENIE.Platform%3DAndroid&hl=en). Check name order, phone numbers and labels with a small sample first. Importing the same file twice can create duplicates.

Mobile file viewers and chat apps may block local HTML scripts or open a VCF directly in the system importer. If file selection or downloads fail, convert on a desktop browser and transfer the resulting VCF to your phone. Contacts on iCloud.com requires a computer or tablet.

## Data handling and limits

| Area | Behavior |
| --- | --- |
| Input | One vCard 2.1 or 3.0 file, up to 24 MiB and 25,000 record blocks. Malformed fragments can count as blocks. |
| Text | Handles folded lines, Quoted-Printable and declared character sets supported by the runtime, including UTF-8 and GB18030. Undecodable cards go on hold. |
| Output | Both targets write UTF-8 vCard 3.0 with CRLF and 75-byte line folding. Missing name fields are reconstructed where possible and flagged. |
| Fields | Covers names, phones, emails, addresses, organizations, notes, birthdays and HTTP(S) URLs. Some custom fields and parameters can be lost. Unsupported properties generally appear in `skipped`. `REV` and `PRODID` are omitted silently. |
| Photos | Recognizes embedded Base64 with JPEG, PNG, GIF or BMP signatures. It does not fetch external images or verify that every image fully decodes. |
| iPhone / iCloud | CardPort checks 256 KiB per output card and 224 KiB of combined embedded photos per card. [Apple’s published limits](https://support.apple.com/en-us/103188) use KB. The receiving service makes the final decision. |
| Android | Skips those two size checks and warns about some Apple custom labels. Destination limits still apply. [Google Contacts on the web](https://support.google.com/contacts/answer/15147365?hl=en) lists imports above 3,000 contacts at a time as a possible failure. |

Phone matching strips spaces, dots, parentheses and hyphens, then compares at least six digits with an optional leading `+`. Email matching ignores case and surrounding whitespace. There is no country-code inference, comparison against your existing phone book or automatic merging. Match lists are hints and can be abbreviated when many people share a number.

**Keep the original.** Reports contain record numbers, versions, output byte counts, warnings, match references, skipped property names and failure codes. They cannot reconstruct excluded cards. The app requests no address-book access, uploads no contacts and uses no browser storage. Protect the exported VCF as personal data. Importing into a cloud account can trigger sync.

## CLI

Use Node.js 20 or later. The CLI has no runtime dependencies.

```sh
node cli.js --help
node cli.js examples/contacts.vcf ./review-iphone
node cli.js examples/contacts.vcf ./review-android --android --no-photos
```

Usage is `node cli.js INPUT.vcf NEW_DIRECTORY [--android] [--no-photos]`. The default is iPhone / iCloud with embedded photos included. Choose a **new** output directory under an existing parent. A completed analysis creates `report.json` and writes `contacts.vcf` only if at least one card is ready.

| Exit | Meaning |
| --- | --- |
| `0` | All cards converted. Review warnings before importing. |
| `1` | One or more cards are on hold, possibly all. The example intentionally returns `1` with five exported cards and six report entries. |
| `2` | Invalid arguments, unreadable input, a parsing limit or a filesystem error, including an existing destination directory. |

## Development and validation

```sh
npm ci --ignore-scripts
npm test
```

Run `npm run build` after changing `src/` or the sample. Tests verify that the single-file app is current and exercise the parser, CLI and browser DOM interactions. All 14 tests passed locally, including quoted parameter delimiters and invalid birthdays. Invalid dates are reported as skipped `BDAY` fields so other valid details can still be exported.

On macOS, this additional check reads the exported file using Apple Contacts serialization. It never opens or modifies the system address book.

```sh
tmp="$(mktemp -d)"
rc=0
node cli.js examples/contacts.vcf "$tmp/cards" || rc=$?
test "$rc" -eq 1 && swift test/AppleImport.swift "$tmp/cards/contacts.vcf"
```

The native check read five cards, four phone numbers, three email addresses and the expected Chinese name. In a separate local run, Apple Contacts read 20 phone numbers and four email addresses from the converted [public Android fixture in cozy/cozy-vcard](https://github.com/cozy/cozy-vcard/blob/master/test/android-full.vcf). Physical phones and cloud imports have not been verified. Please use synthetic contacts when reporting issues.

[MIT license](LICENSE)
