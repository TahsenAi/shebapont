(function () {
  const $ = s => document.querySelector(s);
  async function isAdmin() { const user = FirebaseData.auth.currentUser; return !!user && !!(await user.getIdTokenResult()).claims.admin; }
  async function protect() {
    if (!(await isAdmin())) { await FirebaseData.signOut(); location.href = 'index.html?error=unauthorized'; return false; }
    FirebaseData.watchAdminRequests(items => {
      const serialized = JSON.stringify(items);
      localStorage.setItem('sp_demo_requests', serialized);
      const requestView = $('#requests-table') || $('#admin-detail');
      const snapshotKey = `firebase-admin-view:${location.pathname}${location.search}`;
      if (requestView && sessionStorage.getItem(snapshotKey) !== serialized) {
        sessionStorage.setItem(snapshotKey, serialized);
        location.reload();
      }
    });
    return true;
  }
  document.addEventListener('DOMContentLoaded', () => {
    const form = $('#admin-login');
    if (form) form.addEventListener('submit', async event => {
      event.preventDefault(); event.stopImmediatePropagation();
      const error = $('#login-error');
      try {
        await FirebaseData.auth.signInWithEmailAndPassword($('#admin-email').value.trim(), $('#admin-password').value);
        if (!(await isAdmin())) throw new Error('এই অ্যাকাউন্টে প্রশাসক অনুমতি নেই।');
        location.href = 'dashboard.html';
      } catch (e) { await FirebaseData.signOut(); error.textContent = e.message; }
    }, true);
    if (document.body.dataset.admin === 'yes') FirebaseData.auth.onAuthStateChanged(user => { if (user) protect(); else location.href = 'index.html'; });
    $('#admin-logout')?.addEventListener('click', () => FirebaseData.signOut());
    const save = $('#save-status');
    if (save) save.addEventListener('click', async event => { event.preventDefault(); event.stopImmediatePropagation(); try { await FirebaseData.updateStatus(new URLSearchParams(location.search).get('id'), $('#new-status').value); $('#save-msg').textContent = 'Firebase-এ আপডেট হয়েছে'; } catch (e) { $('#save-msg').textContent = e.message; } }, true);
  });
})();
