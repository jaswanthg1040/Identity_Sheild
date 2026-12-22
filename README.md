# IdentityShield AI

Privacy-first mobile web application featuring invisible pixel steganography, cryptographic photo fingerprinting, chain tracking (`A -> B -> C`), protected viewer screenshot deterrence, a forensic photo scanner, Google app risk scoring, plain-language AI privacy settings, AI-powered deletion request generation, and Google Login via Firebase + Firestore.

## Scope

- Protects photos shared through **IdentityShield AI** (does not monitor WhatsApp or Instagram).
- Uses client-side HTML5 Canvas LSB steganography and perceptual `dHash` fingerprinting.
- Persists user profiles, protected photo metadata, evidence logs, and AI deletion requests in Firebase Firestore.

## Local setup

1. Copy `.env.example` to `.env`.
2. Fill in the Firebase values from your Firebase project and set `GEMINI_API_KEY` if you want AI deletion-request drafts.
3. Run `npm install` and `npm run dev`.

Keep `.env` and `firebase-applet-config.json` local; do not commit Firebase configuration or API keys.
