# Firebase copy

This folder is an isolated copy of the original customer and admin UI. The original `customer/`, `admin/`, and `shared/` files were not modified.

## Architecture
- `customer/`: Firebase Auth customer UI, Firestore service requests, Storage evidence uploads.
- `admin/`: Firebase Auth admin UI. It requires the **server-issued** `admin: true` custom claim.
- `shared/firebase.js`: the only public Firebase Web App initialization point.
- `firestore.rules` and `storage.rules`: deploy these rules before using the app.

## Firebase Console steps
1. In Authentication, enable **Email/Password**. This implementation uses email/password rather than the original insecure demo phone field.
2. Create Firestore in production mode and paste `firestore.rules` into Rules.
3. Create Storage and paste `storage.rules` into Rules.
4. Create the first admin user in Authentication. Set its custom claim from a trusted Admin SDK environment only, never browser code:
   `await getAuth().setCustomUserClaims('ADMIN_UID', { admin: true })`
   Then the admin signs out and signs back in to refresh the token.
5. Deploy the supplied composite index for the customer request list using the Firebase CLI command below.
6. Add the Vercel production domain and localhost to Authentication > Settings > Authorized domains.

## Local and Vercel
```bash
cd /c/Users/Md\ Tahsen/Downloads/sheba-point-platform
python -m http.server 8080
# customer: http://localhost:8080/firebase/customer/
# admin:    http://localhost:8080/admin/sakib

# Authenticate and deploy only the supplied Firebase rules/indexes.
# This never uploads a service-account key.
npx firebase-tools login
npx firebase-tools use shebapoint-23f5b --config firebase/firebase.json
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --config firebase/firebase.json

git init
git add firebase index.html vercel.json
git commit -m "Add isolated Firebase Sheba Point copy"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
npx vercel --prod
```

Do not deploy the rules until they have been reviewed against the required retention and privacy policy. Firebase Web API keys identify a project but are not privileged secrets. Service-account credentials must never be put in this repository or browser code.
