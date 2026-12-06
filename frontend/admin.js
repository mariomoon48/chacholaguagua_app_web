(() => {
  'use strict';

  const SUPABASE_URL = 'https://rmgmxnzulouwlhefxmgw.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_kKvjzi6xPfyLPZYvzfvbKQ_NdfbdMeS';
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  let activeTab = 'flagged';
  let currentUid = null;
  let reviews = [];
  let reports = [];
  let profiles = [];
  let toastTimer = null;

  const $ = id => document.getElementById(id);

  function showToast(msg, type = 'ok') {
    const el = $('toast');
    el.textContent = msg;
    el.className = `toast ${type} show`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function esc(s) {
    return s == null ? '' : String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  async function checkAccess() {
    const { data } = await db.auth.getSession();
    const user = data?.session?.user;
    currentUid = user?.id || null;

    if (!user) {
      $('loginBox').classList.remove('hidden');
      $('deniedBox').classList.add('hidden');
      $('panelBox').classList.add('hidden');
      $('adminLogoutBtn').classList.add('hidden');
      return;
    }

    $('adminLogoutBtn').classList.remove('hidden');
    $('loginBox').classList.add('hidden');

    const { data: prof } = await db
      .from('perfiles')
      .select('rol, baneado')
      .eq('id', user.id)
      .maybeSingle();

    if (!prof || prof.rol !== 'admin' || prof.baneado) {
      $('deniedBox').classList.remove('hidden');
      $('panelBox').classList.add('hidden');
      return;
    }

    $('deniedBox').classList.add('hidden');
    $('panelBox').classList.remove('hidden');
    loadData();
  }

  async function loadData() {
    const [r1, r2, r3] = await Promise.all([
      db.from('resenas').select('*').order('created_at', { ascending: false }).limit(200),
      db.from('reportes').select('*').order('created_at', { ascending: false }).limit(200),
      db.from('perfiles').select('id, alias, rol, baneado, created_at').order('created_at', { ascending: false }).limit(200)
    ]);
    reviews = r1.data || [];
    reports = r2.data || [];
    profiles = r3.data || [];
    render();
  }

  function isUserBanned(uid) {
    if (!uid) return false;
    return Boolean(profiles.find(p => p.id === uid)?.baneado);
  }

  function render() {
    const box = $('admContent');

    if (activeTab === 'reports') {
      if (!reports.length) {
        box.innerHTML = '<div class="empty">No hay reportes registrados.</div>';
        return;
      }
      box.innerHTML = reports.map(rep => `
        <article class="review-card" style="padding:14px 16px;">
          <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <span class="mono" style="font-weight:700;">Reseña #${esc(rep.resena_id)}</span>
            <span class="mono" style="font-size:0.74rem;color:var(--muted);">${new Date(rep.created_at).toLocaleString('es-ES')}</span>
          </div>
          <p style="font-size:0.88rem;margin-bottom:10px;">${esc(rep.motivo)}</p>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn-outline danger" data-del-rep="${esc(rep.id)}">Descartar reporte</button>
          </div>
        </article>
      `).join('');
      return;
    }

    if (activeTab === 'banned') {
      const bannedList = profiles.filter(p => p.baneado);
      if (!bannedList.length) {
        box.innerHTML = '<div class="empty">No hay ninguna cuenta suspendida actualmente.</div>';
        return;
      }
      box.innerHTML = bannedList.map(u => `
        <article class="review-card" style="padding:14px 16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;">@${esc(u.alias)}</div>
              <div class="mono" style="font-size:0.72rem;color:var(--muted);">${esc(u.id)}</div>
            </div>
            <button type="button" class="btn-primary" data-unban-user="${esc(u.id)}">Quitar suspensión</button>
          </div>
        </article>
      `).join('');
      return;
    }

    const list = activeTab === 'flagged'
      ? reviews.filter(r => !r.visible || r.reportes_count > 0)
      : reviews;

    if (!list.length) {
      box.innerHTML = '<div class="empty">No hay reseñas pendientes de moderación.</div>';
      return;
    }

    box.innerHTML = list.map(r => {
      const banned = isUserBanned(r.user_id);
      const canBan = r.user_id && r.user_id !== currentUid && !banned;
      return `
        <article class="review-card">
          <div class="rc-top">
            <div class="rc-route">
              <span class="line-plate">${esc(r.linea)}</span>
              <div>
                <div class="rc-headline">Reseña #${esc(r.id)} · ${r.autor_alias ? '@' + esc(r.autor_alias) : 'Invitado'}</div>
                <div class="rc-submeta">
                  Reportes: ${r.reportes_count || 0} · Estado: ${r.visible ? 'Visible' : 'Oculta'}
                  ${banned ? ' · <strong>Usuario suspendido</strong>' : ''}
                </div>
              </div>
            </div>
            <span class="rc-date">${new Date(r.created_at).toLocaleString('es-ES')}</span>
          </div>
          <div class="rc-body">
            ${r.chofer_comentario ? `<p class="rc-comment"><strong>Chófer:</strong> ${esc(r.chofer_comentario)}</p>` : ''}
            ${r.guagua_comentario ? `<p class="rc-comment"><strong>Guagua:</strong> ${esc(r.guagua_comentario)}</p>` : ''}
            ${!r.chofer_comentario && !r.guagua_comentario ? '<p style="font-size:0.82rem;color:var(--muted);">Sin comentarios de texto.</p>' : ''}
          </div>
          <div class="rc-foot">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${r.visible
                ? `<button type="button" class="btn-outline" data-hide="${esc(r.id)}">Ocultar</button>`
                : `<button type="button" class="btn-primary" data-restore="${esc(r.id)}">Restaurar</button>`
              }
              <button type="button" class="btn-outline danger" data-delete="${esc(r.id)}">Eliminar</button>
              ${canBan
                ? `<button type="button" class="btn-outline danger" data-ban-user="${esc(r.user_id)}">Banear autor</button>`
                : ''
              }
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  $('admGoogleBtn').addEventListener('click', async () => {
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await db.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) showToast('Error con Google: ' + error.message, 'error');
  });

  $('adminLoginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({
      email: $('admEmail').value.trim(),
      password: $('admPass').value
    });
    if (error) return showToast('Credenciales incorrectas.', 'error');
    checkAccess();
  });

  $('adminLogoutBtn').addEventListener('click', async () => {
    await db.auth.signOut();
    checkAccess();
  });

  $('admRefreshBtn').addEventListener('click', loadData);

  document.addEventListener('click', async e => {
    const tab = e.target.closest('[data-adm-tab]');
    if (tab) {
      activeTab = tab.dataset.admTab;
      document.querySelectorAll('[data-adm-tab]').forEach(b => b.classList.toggle('active', b.dataset.admTab === activeTab));
      return render();
    }

    const hideBtn = e.target.closest('[data-hide]');
    if (hideBtn) {
      const { error } = await db.from('resenas').update({ visible: false }).eq('id', hideBtn.dataset.hide);
      if (error) return showToast(error.message, 'error');
      showToast('Reseña ocultada.');
      return loadData();
    }

    const restBtn = e.target.closest('[data-restore]');
    if (restBtn) {
      const { error } = await db.from('resenas').update({ visible: true, reportes_count: 0 }).eq('id', restBtn.dataset.restore);
      if (error) return showToast(error.message, 'error');
      await db.from('reportes').delete().eq('resena_id', restBtn.dataset.restore);
      showToast('Reseña restaurada y reportes limpiados.');
      return loadData();
    }

    const delBtn = e.target.closest('[data-delete]');
    if (delBtn) {
      if (!confirm('¿Eliminar definitivamente esta reseña?')) return;
      const { error } = await db.from('resenas').delete().eq('id', delBtn.dataset.delete);
      if (error) return showToast(error.message, 'error');
      showToast('Reseña eliminada.');
      return loadData();
    }

    const delRep = e.target.closest('[data-del-rep]');
    if (delRep) {
      const { error } = await db.from('reportes').delete().eq('id', delRep.dataset.delRep);
      if (error) return showToast(error.message, 'error');
      showToast('Reporte descartado.');
      return loadData();
    }

    const banBtn = e.target.closest('[data-ban-user]');
    if (banBtn) {
      if (!confirm('¿Suspender esta cuenta y ocultar todas sus reseñas?')) return;
      const { error } = await db.rpc('admin_banear_usuario', { p_user_id: banBtn.dataset.banUser, p_baneado: true });
      if (error) return showToast(error.message, 'error');
      showToast('Cuenta suspendida y reseñas ocultadas.');
      return loadData();
    }

    const unbanBtn = e.target.closest('[data-unban-user]');
    if (unbanBtn) {
      const { error } = await db.rpc('admin_banear_usuario', { p_user_id: unbanBtn.dataset.unbanUser, p_baneado: false });
      if (error) return showToast(error.message, 'error');
      showToast('Suspensión retirada.');
      return loadData();
    }
  });

  db.auth.onAuthStateChange(() => { checkAccess(); });
  checkAccess();
})();