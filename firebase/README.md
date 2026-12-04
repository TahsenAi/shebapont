# Firebase production copy

## Fixed deployment model
This repository deploys once to Vercel. The root `index.html` forwards `/` to `/firebase/customer/`. `vercel.json` maps `/admin/sakib` and all `/admin/*` navigation/assets to the copied admin site. Do **not** use GitHub Pages project-prefix URLs such as `/sheba-point/firebase/customer/`; those URLs are the source of the reported 404s because GitHub Pages does not apply Vercel rewrites.

## User authentication
Customer access is **Firebase Phone Authentication only**. The login page sends an OTP after reCAPTCHA verification. Firebase creates new Auth users at first successful verification. `users/{uid}` is created or updated by the client with the verified phone number. There is no customer email/password registration UI.

## Telegram architecture
`functions/index.js` owns Telegram delivery. The admin settings page calls protected Cloud Functions to encrypt and save a bot configuration. Browser code never reads the saved token and callable functions never return it. Firestore triggers notify new requests, status changes, first user records, and audit events, so notifications run with the websites and admin computer closed. Delivery documents keyed by the event ID prevent duplicate trigger deliveries.

The `TELEGRAM_CONFIG_KEY` is a backend-only Firebase Functions Secret used for AES-GCM encryption. It is **not** a bot token. Never commit it, a bot token, service account JSON, or `.env` files.

## Firebase Console configuration
1. Enable **Phone** in Authentication > Sign-in method. Add the Vercel domain and `localhost` to Authorized domains. Configure reCAPTCHA/phone testing numbers as appropriate.
2. Create Firestore and Storage in production mode.
3. Create a Firebase Authentication user for the administrator and set the custom claim `{ admin: true }` using a trusted Admin SDK environment. Sign out/in after changing claims.
4. Enable Cloud Functions and billing if required by your Firebase plan. Functions need outbound HTTPS access to Telegram.
5. Apply the supplied rules, index, and Functions deployment.

## Git Bash commands
```bash
cd /c/Users/Md\ Tahsen/Downloads/sheba-point-platform
python -m http.server 8080
# User:  http://localhost:8080/firebase/customer/
# Admin: http://localhost:8080/firebase/admin/

# Install function dependencies once.
cd firebase/functions && npm install && cd ../..

# Sign in and configure a backend encryption secret.
npx firebase-tools login
openssl rand -base64 32 | npx firebase-tools functions:secrets:set TELEGRAM_CONFIG_KEY --project shebapoint-23f5b

# Deploy rules, index, and server-side functions.
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage,functions --project shebapoint-23f5b --config firebase/firebase.json

# Commit and deploy one repository to Vercel.
git init
git add .
git commit -m "Deploy Firebase user, admin, and notification backend"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
npx vercel --prod
```

## Validation performed locally
- Every custom browser and Cloud Functions script passed `node --check`.
- Customer source contains no email/password sign-in call and contains Phone OTP sign-in.
- Vercel/Firebase configuration JSON parses.
- Rules, index, route destination, and static-link checks were performed before this upgrade.

Live OTP sending, Firestore writes, Cloud Function deployment, Telegram delivery, and Vercel rewrites require the Console settings, real admin account, bot token, network access, and deployment commands above. They have not been claimed as live-tested here.
