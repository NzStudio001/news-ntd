// Firebase web config for NEWS NTD. These values are not secret: they only
// identify the project. Access is controlled by firestore.rules and storage.rules.
export const firebaseConfig = {
  apiKey: 'AIzaSyA84YxfGNtovcwE509ksiku4CnpdnIJhek',
  authDomain: 'news-ntd-genco.firebaseapp.com',
  projectId: 'news-ntd-genco',
  storageBucket: 'news-ntd-genco.firebasestorage.app',
  messagingSenderId: '680177664372',
  appId: '1:680177664372:web:82a5befdda69b93b78ac21'
};

// Usernames are Firebase email/password accounts named <username>@LOGIN_DOMAIN.
// Create them in the Firebase console: Authentication > Users > Add user.
export const LOGIN_DOMAIN = 'newsntd.local';

// The owner can always view and edit, and is the only one who can change the
// access list (Firestore document ntd/access). Keep in step with the rules files.
export const OWNER_USERNAME = 'nazrin';
export const OWNER_EMAIL = 'nazrinnordinj222@gmail.com';   // Google account, used by tools/import.html

export const SDK = 'https://www.gstatic.com/firebasejs/13.5.0/';
