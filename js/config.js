// ============================================================
//  FAMILY HUB - the ONE place for backend settings.
//
//  backend is "firebase": everyone shares one family database and
//  phones stay in sync. ("local" = practice mode, saved on one phone only.)
//
//  To turn on syncing between phones, see SETUP-FOR-SEAN.md.
//  The short version: paste the settings Firebase gives you
//  below, change backend to "firebase", and save.
//
//  (These Firebase values are NOT passwords. They only say which
//  database to talk to. The family password and the database rules
//  are what keep the data private.)
// ============================================================
export const CONFIG = {
  backend: 'firebase', // 'local' = this phone only | 'firebase' = synced

  // Used only when backend is 'firebase':
  firebase: {
    apiKey: 'AIzaSyBH8tDsSnobQnA9cHrVuJHHk6tFOSWadV0',
    authDomain: 'family-hub-97a9a.firebaseapp.com',
    projectId: 'family-hub-97a9a',
    appId: '1:294763562335:web:d8162c0a43158d3cc5e2ea',
  },

  // The shared family login. This is a made-up address (not a real inbox).
  // Everyone types only the PASSWORD, once per phone. It must match the
  // email in firestore.rules and the user you create in Firebase.
  familyEmail: 'familyhub@example.com',

  emulator: null, // for automatic tests only. Leave as null.
};
