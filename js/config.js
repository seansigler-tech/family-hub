// ============================================================
//  FAMILY HUB - the ONE place for backend settings.
//
//  Right now backend is "local": everything is saved only on the
//  phone you're using (great for trying it out).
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
  backend: 'local', // 'local' = this phone only | 'firebase' = synced

  // Used only when backend is 'firebase':
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: '',
  },

  // The shared family login. This is a made-up address (not a real inbox).
  // Everyone types only the PASSWORD, once per phone. It must match the
  // email in firestore.rules and the user you create in Firebase.
  familyEmail: 'familyhub@example.com',

  emulator: null, // for automatic tests only. Leave as null.
};
