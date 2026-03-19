// auth.js — Firebase Google Authentication

const Auth = {
  auth: null,
  currentUser: null,

  init() {
    if (!window.firebase || !window.FIREBASE_CONFIG) return;

    if (!firebase.apps.length) {
      firebase.initializeApp(window.FIREBASE_CONFIG);
    }

    this.auth = firebase.auth();

    this.auth.onAuthStateChanged(user => {
      this.currentUser = user;
      if (user) {
        onGoogleLoginSuccess(user);
      }
    });
  },

  async loginWithGoogle() {
    if (!this.auth) {
      throw new Error('Firebase not configured. See firebase-config.js');
    }
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await this.auth.signInWithPopup(provider);
    return result.user;
  },

  async logout() {
    if (this.auth) await this.auth.signOut();
    this.currentUser = null;
  },

  getDisplayName() {
    return this.currentUser?.displayName || null;
  },

  getPhotoURL() {
    return this.currentUser?.photoURL || null;
  },

  getEmail() {
    return this.currentUser?.email || null;
  }
};
