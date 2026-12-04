/* Public Firebase Web App identifiers only. Privileged operations are Cloud Functions. */
const firebaseConfig = {
  apiKey: "AIzaSyD4NeAu1vWRRoN2Q6SF9Y8OhCW6VKCk-0",
  authDomain: "shebapoint-23f5b.firebaseapp.com",
  projectId: "shebapoint-23f5b",
  storageBucket: "shebapoint-23f5b.firebasestorage.app",
  messagingSenderId: "283268051565",
  appId: "1:283268051565:web:0a041a6370d49a68ed8564",
  measurementId: "G-M9WP37J3DK"
};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth(), db = firebase.firestore(), storage = firebase.storage();
async function ensureUser(user) {
  if (!user) return;
  const ref = db.collection('users').doc(user.uid), snap = await ref.get();
  if (!snap.exists) await ref.set({ uid:user.uid, phoneNumber:user.phoneNumber || '', createdAt:firebase.firestore.FieldValue.serverTimestamp(), lastLoginAt:firebase.firestore.FieldValue.serverTimestamp() });
  else await ref.update({ phoneNumber:user.phoneNumber || '', lastLoginAt:firebase.firestore.FieldValue.serverTimestamp() });
}
window.FirebaseData = {
  auth, db, storage,
  ensureUser,
  functions: () => { if (!firebase.functions) throw new Error('Cloud Functions SDK is unavailable.'); return firebase.functions(); },
  async createRequest(request, files) {
    const user=auth.currentUser; if (!user) throw new Error('অনুগ্রহ করে OTP দিয়ে লগইন করুন।');
    const ref=db.collection('serviceRequests').doc();
    const uploads=await Promise.all([...files].filter(f=>f&&f.name).map(async file=>{
      if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name} 10MB-এর বেশি।`);
      const path=`requestEvidence/${user.uid}/${ref.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
      const result=await storage.ref(path).put(file,{contentType:file.type});
      return {name:file.name,path,contentType:file.type,size:file.size,url:await result.ref.getDownloadURL()};
    }));
    await ref.set({...request,uid:user.uid,phone:user.phoneNumber||'',attachments:uploads,status:'Pending',createdAt:firebase.firestore.FieldValue.serverTimestamp(),updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
    return ref.id;
  },
  watchMyRequests(callback,error){const user=auth.currentUser; if(!user)return()=>{};return db.collection('serviceRequests').where('uid','==',user.uid).orderBy('createdAt','desc').onSnapshot(s=>callback(s.docs.map(d=>({id:d.id,...d.data(),createdAt:d.data().createdAt?.toDate?.()?.toISOString()||new Date().toISOString()}))),error);},
  watchAdminRequests(callback,error){return db.collection('serviceRequests').orderBy('createdAt','desc').onSnapshot(s=>callback(s.docs.map(d=>({id:d.id,...d.data(),createdAt:d.data().createdAt?.toDate?.()?.toISOString()||new Date().toISOString()}))),error);},
  async updateStatus(id,status){const user=auth.currentUser; if(!user) throw new Error('Administrator authentication is required.'); const ref=db.collection('serviceRequests').doc(id), snap=await ref.get(); if(!snap.exists) throw new Error('Request not found.'); const batch=db.batch(); batch.update(ref,{status,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:user.uid}); batch.set(db.collection('auditLogs').doc(),{action:'Request status updated',summary:`${id}: ${snap.data().status||'Unknown'} → ${status}`,requestId:id,actorUid:user.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp()}); return batch.commit();},
  signOut(){return auth.signOut();}
};
