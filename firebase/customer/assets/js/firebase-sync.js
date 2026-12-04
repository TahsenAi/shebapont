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
  function attachPhoneLogin() {
    const form = $('#phone-login-form'); if (!form) return;
    let confirmation, verifier;
    const normalise = value => { const n=value.replace(/[\s-]/g,''); return n.startsWith('01') ? `+880${n.slice(1)}` : n; };
    try { verifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', { size:'normal' }); verifier.render(); } catch (e) { setError('reCAPTCHA প্রস্তুত করা যায়নি। পৃষ্ঠাটি রিফ্রেশ করুন।'); return; }
    form.addEventListener('submit', async event => { event.preventDefault(); const number=normalise($('#phone').value); if (!/^\+8801\d{9}$/.test(number)) return setError('দেশের কোডসহ সঠিক নম্বর লিখুন, যেমন +8801XXXXXXXXX'); const button=$('#send-otp'); button.disabled=true; setError(''); try { confirmation=await FirebaseData.auth.signInWithPhoneNumber(number,verifier); $('#otp-wrap').hidden=false; $('#verify-otp').hidden=false; button.hidden=true; $('#otp').focus(); } catch(e) { button.disabled=false; verifier.clear(); verifier=new firebase.auth.RecaptchaVerifier('recaptcha-container',{size:'normal'}); verifier.render(); setError(e.message||'OTP পাঠানো যায়নি।'); } });
    $('#verify-otp').addEventListener('click', async () => { if(!confirmation) return; const otp=$('#otp').value.trim(); if(!/^\d{6}$/.test(otp)) return setError('৬ সংখ্যার OTP লিখুন।'); const button=$('#verify-otp'); button.disabled=true; setError(''); try { const credential=await confirmation.confirm(otp); await FirebaseData.ensureUser(credential.user); location.href='dashboard.html'; } catch(e) { button.disabled=false; setError(e.message||'OTP যাচাই করা যায়নি।'); } });
  }
  document.addEventListener('DOMContentLoaded', () => {
    FirebaseData.auth.onAuthStateChanged(user => {
      if (document.body.dataset.auth === 'required' && !user) location.href = location.pathname.includes('/pages/') ? '../login.html' : 'login.html';
      if (user) { FirebaseData.ensureUser(user).catch(() => {}); syncRequests(); }
    });
    attachPhoneLogin(); attachRequestSubmit();
    document.querySelector('[data-logout]')?.addEventListener('click', () => FirebaseData.signOut());
  });
})();
