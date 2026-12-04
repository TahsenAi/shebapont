(function () {
  const $ = s => document.querySelector(s);
  const state = { unsubscribe: null };
  function currentPhone() { return FirebaseData.auth.currentUser?.phoneNumber || ''; }
  function setError(message) { const el = $('#login-error'); if (el) el.textContent = message; }
  function syncRequests() {
    if (state.unsubscribe) state.unsubscribe();
    state.unsubscribe = FirebaseData.watchMyRequests(items => {
      const serialized = JSON.stringify(items);
      localStorage.setItem('sp_demo_requests', serialized);
      window.dispatchEvent(new Event('firebase-requests-updated'));
      const requestView = $('#my-requests') || $('#request-detail');
      const snapshotKey = `firebase-request-view:${location.pathname}${location.search}`;
      if (requestView && sessionStorage.getItem(snapshotKey) !== serialized) {
        sessionStorage.setItem(snapshotKey, serialized);
        location.reload();
      }
    });
  }
  function attachRequestSubmit() {
    const form = $('#service-form');
    if (!form) return;
    form.addEventListener('submit', async event => {
      event.preventDefault(); event.stopImmediatePropagation();
      const user = FirebaseData.auth.currentUser;
      if (!user) { location.href = '../login.html'; return; }
      const fd = new FormData(form);
      const fields = {}, documents = fd.getAll('documents'), files = fd.getAll('attachments').concat(fd.getAll('proof_files'));
      for (const [key, value] of fd.entries()) if (!(value instanceof File) && key !== 'documents') fields[key] = value;
      const button = form.querySelector('[type=submit]'); button.disabled = true; button.textContent = 'জমা হচ্ছে...';
      try {
        const id = await FirebaseData.createRequest({ type: document.body.dataset.form, title: document.querySelector('[data-title]')?.textContent || 'সেবা আবেদন', fields, documents, phone: currentPhone() }, files);
        location.href = '../request-success.html?id=' + encodeURIComponent(id);
      } catch (error) { button.disabled = false; button.textContent = 'আবেদন জমা দিন →'; alert(error.message || 'আবেদন জমা দেওয়া যায়নি।'); }
    }, true);
  }
  function attachEmailLogin() {
    const form = $('#login-form'); if (!form) return;
    form.addEventListener('submit', async event => {
      event.preventDefault(); event.stopImmediatePropagation();
      const email = $('#email')?.value.trim(), password = $('#password')?.value;
      if (!email || !password) return setError('ইমেইল ও পাসওয়ার্ড লিখুন');
      try { await FirebaseData.auth.signInWithEmailAndPassword(email, password); location.href = 'dashboard.html'; }
      catch (error) { setError(error.code === 'auth/user-not-found' ? 'অ্যাকাউন্ট পাওয়া যায়নি। আগে নিবন্ধন করুন।' : 'লগইন করা যায়নি: ' + error.message); }
    }, true);
    $('#register')?.addEventListener('click', async () => { const email = $('#email')?.value.trim(), password = $('#password')?.value; try { await FirebaseData.auth.createUserWithEmailAndPassword(email, password); location.href = 'dashboard.html'; } catch (e) { setError(e.message); } });
  }
  document.addEventListener('DOMContentLoaded', () => {
    FirebaseData.auth.onAuthStateChanged(user => {
      if (document.body.dataset.auth === 'required' && !user) location.href = '../login.html';
      if (user) syncRequests();
    });
    attachEmailLogin(); attachRequestSubmit();
    document.querySelector('[data-logout]')?.addEventListener('click', () => FirebaseData.signOut());
  });
})();
