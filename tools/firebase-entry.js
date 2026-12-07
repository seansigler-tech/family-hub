// Only the pieces of Firebase this app uses. Bundled into ../js/vendor/firebase.js by build-vendor.sh
export { initializeApp } from 'firebase/app';
export { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
export {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, setDoc, deleteDoc, onSnapshot,
} from 'firebase/firestore';
