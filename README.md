# NEWS NTD

Training programme dashboard for NTD (TNB Genco), hosted on GitHub Pages with
Firebase for sign-in, data and photos.

- `index.html` - the dashboard (data is not stored here)
- `ntd-firebase.js` - connects the dashboard to Firebase (Google sign-in, Firestore, Storage)
- `firebase-config.js` - Firebase project settings and the owner email
- `firestore.rules`, `storage.rules` - who may view and edit (deploy with `firebase deploy --only firestore:rules,storage`)

## Access
People sign in with a username and password. Each username is a Firebase
email/password account named `<username>@newsntd.local`.

To add someone:
1. Firebase console > Authentication > Users > Add user: email `<username>@newsntd.local`, and a password.
2. Firestore > `ntd/access`: add that same email to `editors` (view and edit) or `viewers` (view only).

Always create the account (step 1) before adding it to the list (step 2).
The owner (`nazrin`) is set in `firebase-config.js` and both rules files.
To change a password: Authentication > Users > the account's menu > Reset password is for real
emails only, so instead delete the user and add it again with a new password.

## Data
- Firestore `ntd/data` - the whole dashboard as one JSON text (`json` field)
- Firestore `history/*` - the previous version, saved automatically on every save
- Storage `images/<id>.jpg` - photos
