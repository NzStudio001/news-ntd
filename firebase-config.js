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

// The owner can always view and edit, and is the only one who can change
// the access list (Firestore document ntd/access). Keep in step with the rules files.
export const OWNER_EMAIL = 'nazrinnordinj222@gmail.com';

export const SDK = 'https://www.gstatic.com/firebasejs/13.5.0/';
