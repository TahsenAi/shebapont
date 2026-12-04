/* Firebase browser client. This file contains only public Web App identifiers. */
const firebaseConfig = {
  apiKey: "AIzaSyD4NeAu1vWRRoN2Q6SF9Y8OhCW6VKCk5-0",
  authDomain: "shebapoint-23f5b.firebaseapp.com",
  projectId: "shebapoint-23f5b",
  storageBucket: "shebapoint-23f5b.firebasestorage.app",
  messagingSenderId: "283268051565",
  appId: "1:283268051565:web:0a041a6370d49a68ed8564",
  measurementId: "G-M9WP37J3DK"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

window.FirebaseData = {
  auth, db, storage,
  async createRequest(request, files) {
    const user = auth.currentUser;
    if (!user) throw new Error('অনুগ্রহ করে আবার লগইন করুন।');
    const ref = db.collection('serviceRequests').doc();
    const uploads = await Promise.all([...files].filter(f => f && f.name).map(async file => {
      const path = `requestEvidence/${user.uid}/${ref.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const result = await storage.ref(path).put(file, { contentType: file.type });
      return { name: file.name, path, contentType: file.type, size: file.size, url: await result.ref.getDownloadURL() };
    }));
    await ref.set({ ...request, uid: user.uid, phone: user.phoneNumber || request.phone || '', attachments: uploads, status: 'Pending', createdAt: firebase.firestore.FieldValue.serverTimestamp(), updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    return ref.id;
  },
  watchMyRequests(callback) {
    const user = auth.currentUser;
    if (!user) return () => {};
    return db.collection('serviceRequests').where('uid', '==', user.uid).orderBy('createdAt', 'desc').onSnapshot(s => callback(s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString() }))));
  },
  watchAdminRequests(callback) {
    return db.collection('serviceRequests').orderBy('createdAt', 'desc').onSnapshot(s => callback(s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.()?.toISOString() || new Date().toISOString() }))));
  },
  async updateStatus(id, status) { return db.collection('serviceRequests').doc(id).update({ status, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }); },
  async signOut() { return auth.signOut(); }
};
