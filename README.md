# Fieldglass

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

An observation notebook for a camera or photo. Ask an everyday science question, examine visible evidence, follow up, and keep a local note.

[Open the app](https://fieldglass-mrbrolz.glazeddog2.chatgpt.site) · [Quest #20023](https://github.com/pollinations/pollinations/issues/20023)

## Use it

Upload a JPEG, PNG or WebP, or open the rear camera. Choose a lens and language, connect Pollinations, then Explain this photo. Follow up or save the note to your notebook. Export saved notes as JSON.

The Connect Pollinations control uses official Pollinations Pay. Visitors authorize their own generation budget and expiry. No shared provider key is bundled, no account-management permission is requested, and credentials are not written to this repository. Choose a small budget and short expiry on the consent screen. Requests may be billed even if you cancel them.

## Implementation and privacy

Vision and text use `openai/gpt-5.4-nano`. Photos are reduced to a 1280-pixel JPEG before upload. Only an explicit question sends the selected image to Pollinations. Saved notes contain text, not the photo. All notebook data stays in localStorage. Identification and generated explanations can be wrong; uncertainty is part of each note.

This is a browser-only static app with no application server or analytics. It loads the pinned official `@pollinations/ui@0.1.0-alpha.56` Connect component from jsDelivr and sends API requests directly to `gen.pollinations.ai`. Browser storage can be cleared through browser settings. Model prices and availability can change.

## Run locally

Requires Node 22+ for tests and Python 3 for a static server. There is no build step or dependency install.

```sh
npm test
python3 -m http.server 4311 --directory dist
```

Open http://localhost:4311. Camera and microphone features require localhost or HTTPS and explicit browser permission.

## Validation

`npm test` checks the core data and behavior independently of provider calls. Provider-connected end-to-end verification is documented in `VALIDATION.md`.

## License

MIT. Source by MrBRolz.
