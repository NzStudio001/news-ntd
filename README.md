# NEWS NTD

Training programme dashboard for NTD (TNB Genco), hosted on GitHub Pages with
Firebase for sign-in, data and photos.

- `index.html` - the dashboard (data is not stored here)
- `ntd-firebase.js` - connects the dashboard to Firebase (Google sign-in, Firestore, Storage)
- `firebase-config.js` - Firebase project settings and the owner email
- `firestore.rules`, `storage.rules` - who may view and edit (deploy with `firebase deploy --only firestore:rules,storage`)

## Access
Only signed-in Google accounts on the access list can open the dashboard.
The owner is set in `firebase-config.js` and both rules files. Other people are
added in the Firebase console, Firestore, document `ntd/access`:
`editors` (view and edit) and `viewers` (view only), each a list of emails.

## Data
- Firestore `ntd/data` - the whole dashboard as one JSON text (`json` field)
- Firestore `history/*` - the previous version, saved automatically on every save
- Storage `images/<id>.jpg` - photos
