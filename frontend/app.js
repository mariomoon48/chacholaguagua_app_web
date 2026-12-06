(() => {
  'use strict';

  // =========================================================================
  // CONFIGURACIÓN SUPABASE
  // =========================================================================
  const SUPABASE_URL = 'https://rmgmxnzulouwlhefxmgw.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_kKvjzi6xPfyLPZYvzfvbKQ_NdfbdMeS';

  const PAGE_SIZE = 18;
  const COOLDOWN_MS = 30000;
  const KEY_CONSENT = 'chacholaguagua_cookie_consent';
  const KEY_THEME = 'chacholaguagua_theme';
  const KEY_LAST_POST = 'chacholaguagua_last_post';
  const KEY_REPORTED = 'chacholaguagua_reported_ids';
  const KEY_PENDING = 'chacholaguagua_pending_action';
  const DEFAULT_LINES = ['015', '102', '110', '014', '103', '050'];
  // =========================================================================

  const db = (window.supabase && typeof window.supabase.createClient === 'function')
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

  const MOOD_LABELS = {
    1: { text: 'Muy flojo', cls: 'low' },
    2: { text: 'Mejorable', cls: 'low' },
    3: { text: 'Correcto', cls: 'mid' },
    4: { text: 'Muy bien', cls: '' },
    5: { text: 'Excelente', cls: '' }
  };

  const CATEGORIES = {
    chofer_amabilidad: {
      group: 'chofer', label: 'Amabilidad',
      reasons: {
        bajo: ['Trato seco o distante', 'No resolvió una duda', 'Prisas al subir o bajar'],
        medio: ['Trato correcto sin más', 'Poco comunicativo', 'Normal con mucha gente'],
        alto: ['Trato cercano y de diez', 'Esperó a los pasajeros', 'Ayudó con paradas o tarifa']
      }
    },
    chofer_conduccion: {
      group: 'chofer', label: 'Conducción',
      reasons: {
        bajo: ['Frenazos muy bruscos', 'Rápido en curvas', 'Acelerones sin margen'],
        medio: ['Algún frenazo puntual', 'Conducción normal', 'Mucho tráfico en ruta'],
        alto: ['Trayecto súper suave', 'Muy seguro en curvas', 'Paradas sin tirones']
      }
    },
    guagua_limpieza: {
      group: 'guagua', label: 'Limpieza',
      reasons: {
        bajo: ['Basura o manchas', 'Mal olor en cabina', 'Asientos o cristales sucios'],
        medio: ['Algún papel suelto', 'Aceptable para la hora', 'Cristales algo sucios'],
        alto: ['Impecable y sin basura', 'Olor fresco y limpia', 'Asientos y suelo perfectos']
      }
    },
    guagua_accesibilidad: {
      group: 'guagua', label: 'Accesibilidad',
      reasons: {
        bajo: ['Rampa averiada o sin usar', 'Zona reservada ocupada', 'No bajó la suspensión'],
        medio: ['Acceso justo pero bien', 'Sin aviso visual o sonoro', 'Pasillo estrecho'],
        alto: ['Rampa y acceso de diez', 'Bajó la guagua al parar', 'Espacio amplio y libre']
      }
    },
    guagua_mantenimiento: {
      group: 'guagua', label: 'Mantenimiento',
      reasons: {
        bajo: ['Aire roto o extremo', 'Asientos o timbres rotos', 'Ruidos o vibración fuerte'],
        medio: ['Guagua veterana pero cumple', 'Climatización mejorable', 'Algún timbre no va'],
        alto: ['Temperatura ideal', 'Guagua nueva o cuidada', 'Todo funciona perfecto']
      }
    }
  };

  const BANNED_WORDS = [
    'puta', 'puto', 'putas', 'putos', 'putada', 'puton', 'hijoputa', 'hijaputa',
    'hijodeputa', 'hdp', 'cabron', 'cabrona', 'cabrones', 'cabronazo', 'cabronada',
    'gilipollas', 'gilipolla', 'subnormal', 'subnormales', 'retrasado', 'retrasada',
    'imbecil', 'imbeciles', 'idiota', 'idiotas', 'estupido', 'estupida', 'mongolo',
    'mongola', 'mongolico', 'tarado', 'tarada', 'anormal', 'capullo', 'capulla',
    'maricon', 'maricona', 'marica', 'maricas', 'zorra', 'zorras', 'guarro', 'guarra',
    'mierda', 'mierdas', 'comemierda', 'bobomierda', 'joder', 'jodido', 'jodida',
    'coño', 'coños', 'polla', 'pollas', 'soplapollas', 'chupapollas', 'verga', 'vergas',
    'cojones', 'cojon', 'hostia', 'hostias', 'ostia', 'ostias', 'bastardo', 'bastarda',
    'malparido', 'malparida', 'malnacido', 'malnacida', 'pendejo', 'pendeja',
    'mamaguevo', 'mamahuevo', 'boludo', 'boluda', 'pelotudo', 'pelotuda', 'caraculo',
    'asqueroso', 'asquerosa', 'escoria', 'desgraciado', 'desgraciada', 'sinverguenza',
    'inutil', 'inutiles', 'payaso', 'payasa', 'cerdo', 'cerda', 'rata', 'ratas',
    'tolete', 'toletes', 'machango', 'machanga', 'muerete', 'matate', 'follar',
    'follado', 'follada', 'culo', 'cagar', 'cagada', 'cagon', 'cagona', 'perra', 'zorron'
  ];

  const BANNED_PHRASES = [
    'hijo de puta', 'hija de puta', 'hijos de puta', 'la madre que',
    'vete a la mierda', 'me cago en', 'que te den', 'que le den',
    'ojala se muera', 'ojala te mueras', 'te voy a matar', 'da asco'
  ];

  const formState = {};
  let lineCatalog = [];
  let lineMap = {};
  let rankingData = [];
  let loadedReviews = [];
  let userRides = [];
  let currentOffset = 0;
  let hasMore = false;
  let currentUser = null;
  let currentProfile = null;
  let authMode = 'login';
  let pendingAction = null;
  let appReady = false;
  let activeView = 'reviews';
  let activeLineFilter = '';
  let activeMoodFilter = 'all';
  let activeSort = 'recent';
  let activeReportId = null;
  let toastTimer = null;

  const $ = id => document.getElementById(id);

  // =========================================================================
  // COOKIES, ALMACENAMIENTO Y TEMA
  // =========================================================================
  function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
  function safeRemove(k) { try { localStorage.removeItem(k); } catch {} }

  function savePendingAction(action) {
    pendingAction = action;
    try {
      if (action) sessionStorage.setItem(KEY_PENDING, JSON.stringify(action));
      else sessionStorage.removeItem(KEY_PENDING);
    } catch {}
  }

  function readPendingAction() {
    if (pendingAction) return pendingAction;
    try {
      const raw = sessionStorage.getItem(KEY_PENDING);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  }

  function getConsent() {
    const raw = safeGet(KEY_CONSENT);
    if (!raw) return null;
    try {
      const p = JSON.parse(raw);
      if (typeof p.preferences === 'boolean') return p;
    } catch {}
    return null;
  }
  function hasPrefConsent() {
    const c = getConsent();
    return Boolean(c && c.preferences === true);
  }
  function initCookies() {
    const c = getConsent();
    if (!c) {
      $('cookieBanner').classList.add('visible');
      $('cookiePrefToggle').checked = true;
    } else {
      $('cookieBanner').classList.remove('visible');
      $('cookiePrefToggle').checked = c.preferences;
    }
  }
  function saveConsent(allowPreferences) {
    safeSet(KEY_CONSENT, JSON.stringify({
      necessary: true,
      preferences: Boolean(allowPreferences),
      updatedAt: new Date().toISOString()
    }));
    if (allowPreferences) {
      safeSet(KEY_THEME, document.documentElement.getAttribute('data-theme') || 'light');
    } else {
      safeRemove(KEY_THEME);
    }
    $('cookiePrefToggle').checked = Boolean(allowPreferences);
    $('cookieBanner').classList.remove('visible');
    closeAllModals();
    showToast(allowPreferences ? 'Preferencias de cookies guardadas.' : 'Solo almacenamiento técnico necesario activo.', 'ok');
  }

  const ICON_MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const ICON_SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#131514' : '#008F39');
    $('themeBtn').innerHTML = theme === 'dark' ? ICON_SUN : ICON_MOON;
  }
  function initTheme() {
    applyTheme(hasPrefConsent() ? (safeGet(KEY_THEME) || 'light') : 'light');
  }
  function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (hasPrefConsent()) safeSet(KEY_THEME, next);
  }

  // =========================================================================
  // NORMALIZACIÓN UNIFICADA DE LÍNEAS (15 -> 015, 0015 -> 015, L14 -> 014)
  // =========================================================================
  function normalizeLinea(raw) {
    const cleaned = String(raw || '')
      .trim()
      .toUpperCase()
      .replace(/^L(?:[IÍ]NEA)?\s*/i, '')
      .replace(/[^A-Z0-9]/g, '');
    if (!cleaned) return '';

    const match = cleaned.match(/^0*([0-9]+)([A-Z]*)$/);
    if (match) {
      const num = match[1].length < 3 ? match[1].padStart(3, '0') : match[1];
      return (num + (match[2] || '')).slice(0, 8);
    }
    return cleaned.slice(0, 8);
  }

  // =========================================================================
  // MODERACIÓN ANTI-INSULTOS Y PROTECCIÓN DE DATOS PERSONALES
  // =========================================================================
  function normalizeForModeration(raw) {
    const keptN = String(raw || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u0302\u0304-\u036f]/g, '')
      .normalize('NFC');
    return keptN
      .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e')
      .replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't')
      .replace(/@/g, 'a').replace(/\$/g, 's').replace(/[*_.\-/]+/g, ' ')
      .replace(/([a-zñ])\1{2,}/g, '$1').replace(/\s+/g, ' ').trim();
  }

  function validateTextSafety(raw, { allowShortCode = false } = {}) {
    if (!raw || !raw.trim()) return { ok: true };
    const text = raw.trim();

    if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|es|net|org|io|app|me|ly)\b)/i.test(text)) {
      return { ok: false, reason: 'No se permiten enlaces ni publicidad.' };
    }
    if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text)) {
      return { ok: false, reason: 'No incluyas correos electrónicos ni datos personales.' };
    }
    if (!allowShortCode && /(?:\+34\s?)?[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b/.test(text)) {
      return { ok: false, reason: 'No incluyas números de teléfono.' };
    }
    if (/\b(?:[0-9]{8}[a-z]|[xyz][0-9]{7}[a-z])\b/i.test(text)) {
      return { ok: false, reason: 'No incluyas DNI, NIE ni documentos identificativos.' };
    }
    if (!allowShortCode && /\b\d{4}\s?[b-df-hj-np-tv-z]{3}\b/i.test(text)) {
      return { ok: false, reason: 'No publiques matrículas; usa el número de unidad de la guagua.' };
    }

    const norm = normalizeForModeration(text);
    const collapsed = norm.replace(/([a-zñ])\1+/g, '$1');

    for (const phrase of BANNED_PHRASES) {
      if (norm.includes(phrase) || collapsed.includes(phrase)) {
        return { ok: false, reason: 'Mantén un tono respetuoso apto para todos los públicos.' };
      }
    }

    const tokens = new Set([
      ...norm.split(/[^a-zñ]+/).filter(Boolean),
      ...collapsed.split(/[^a-zñ]+/).filter(Boolean)
    ]);

    for (const bad of BANNED_WORDS) {
      const badC = bad.replace(/([a-zñ])\1+/g, '$1');
      if (tokens.has(bad) || tokens.has(badC)) {
        return { ok: false, reason: 'No se permiten insultos ni lenguaje ofensivo.' };
      }
    }

    return { ok: true };
  }

  // =========================================================================
  // CATÁLOGO REAL DE LÍNEAS DE TENERIFE
  // =========================================================================
  async function loadLineCatalog() {
    try {
      const res = await fetch('lineas.json');
      if (res.ok) {
        lineCatalog = await res.json();
        lineMap = {};
        lineCatalog.forEach(item => { lineMap[normalizeLinea(item.codigo)] = item; });
        $('lineasCatalog').innerHTML = lineCatalog.map(item =>
          `<option value="${esc(item.codigo)}">${esc(item.codigo)} · ${esc(item.ruta)}</option>`
        ).join('');
      }
    } catch {}
  }

  function getLineRoute(code) {
    return lineMap[normalizeLinea(code)]?.ruta || '';
  }

  // =========================================================================
  // AUTENTICACIÓN (GOOGLE OAUTH + CORREO/CONTRASEÑA)
  // =========================================================================
  async function initAuth() {
    if (!db) return;
    const { data } = await db.auth.getSession();
    await syncSession(data?.session || null);

    db.auth.onAuthStateChange((_event, session) => {
      syncSession(session);
    });
  }

  async function syncSession(session) {
    currentUser = session?.user || null;
    currentProfile = null;

    if (currentUser) {
      const { data } = await db
        .from('perfiles')
        .select('id, alias, rol')
        .eq('id', currentUser.id)
        .maybeSingle();

      if (data) {
        currentProfile = data;
      } else {
        const meta = currentUser.user_metadata || {};
        const fromGoogle = (meta.given_name || (meta.full_name || meta.name || '').split(' ')[0] || '').trim();
        const fallbackAlias = (meta.alias || fromGoogle || (currentUser.email || '').split('@')[0] || 'Viajero').slice(0, 24);
        currentProfile = { id: currentUser.id, alias: fallbackAlias, rol: 'usuario' };
      }
      await loadUserRides();
    } else {
      userRides = [];
      renderRidesUI();
    }

    updateAuthUI();

    if (currentUser && appReady) {
      consumePendingAction();
    }

    if (activeView === 'account') {
      if (currentUser) loadMyReviews();
      else setView('reviews');
    } else if (loadedReviews.length) {
      renderReviewsGrid();
    }
  }

  function consumePendingAction() {
    const action = readPendingAction();
    if (!currentUser || !action) return;
    savePendingAction(null);
    $('modal-auth').classList.remove('open');
    if (action.type === 'write') openWriteModal();
    else if (action.type === 'report' && action.id) openReportModal(action.id);
    else if (action.type === 'ride' && action.linea) changeRideCount(action.linea, 1);
  }

  function updateAuthUI() {
    const logged = Boolean(currentUser);
    $('openAuthBtn').classList.toggle('hidden', logged);
    $('userPillBtn').classList.toggle('hidden', !logged);
    $('navAccountTab').classList.toggle('hidden', !logged);
    $('adminLink').classList.toggle('hidden', !(currentProfile && currentProfile.rol === 'admin'));

    if (logged) {
      const alias = currentProfile?.alias || 'Viajero';
      $('userPillName').textContent = alias;
      $('userAvatar').textContent = alias.charAt(0).toUpperCase();
      $('accEmail').textContent = currentUser.email || '';
      $('accAliasInput').value = alias;
    }
    updateWriteAuthBanner();
    updateSummaryRidesIndicator();
  }

  function updateWriteAuthBanner() {
    const box = $('writeAuthBanner');
    if (currentUser) {
      const alias = currentProfile?.alias || 'Viajero';
      box.innerHTML = `<span>Publicando como <strong>@${esc(alias)}</strong>. Puedes editar tu alias o borrar reseñas desde <em>Mi cuenta</em>.</span>`;
    } else {
      box.innerHTML = '<span>Debes iniciar sesión para publicar una valoración.</span>';
    }
  }

  function openAuthModal(notice = '') {
    const noticeEl = $('authNotice');
    if (noticeEl) {
      noticeEl.textContent = notice;
      noticeEl.classList.toggle('hidden', !notice);
    }
    setAuthMode('login');
    openModal('auth');
  }

  function setAuthMode(mode) {
    authMode = mode;
    document.querySelectorAll('[data-auth-mode]').forEach(b => b.classList.toggle('active', b.dataset.authMode === mode));
    $('authAliasGroup').classList.toggle('hidden', mode !== 'signup');
    $('authSubmitBtn').textContent = mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión';
    $('forgotPassBtn').classList.toggle('hidden', mode === 'signup');
    $('authPassword').setAttribute('autocomplete', mode === 'signup' ? 'new-password' : 'current-password');
  }

  async function handleGoogleLogin() {
    if (!db) return showToast('Sin conexión con el servidor.', 'error');
    if (!window.location.protocol.startsWith('http')) {
      return showToast('El acceso con Google funciona cuando la web está publicada en Netlify o localhost.', 'error');
    }

    const btn = $('googleAuthBtn');
    btn.disabled = true;

    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await db.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });

    if (error) {
      btn.disabled = false;
      showToast('Error al conectar con Google: ' + error.message, 'error');
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    if (!db) return showToast('Sin conexión con el servidor.', 'error');

    const email = $('authEmail').value.trim();
    const password = $('authPassword').value;
    const alias = $('authAlias').value.trim();
    const btn = $('authSubmitBtn');

    if (authMode === 'signup') {
      if (alias.length < 2) return showToast('Elige un alias de al menos 2 caracteres.', 'error');
      const check = validateTextSafety(alias);
      if (!check.ok) return showToast(check.reason, 'error');
    }

    btn.disabled = true;
    btn.textContent = authMode === 'signup' ? 'Creando cuenta...' : 'Entrando...';

    try {
      if (authMode === 'signup') {
        const { data, error } = await db.auth.signUp({
          email,
          password,
          options: { data: { alias } }
        });
        if (error) return showToast(error.message, 'error');

        $('authForm').reset();
        $('modal-auth').classList.remove('open');
        if (data.session) {
          showToast(`¡Bienvenido, @${alias}!`, 'ok');
        } else {
          savePendingAction(null);
          showToast('Cuenta creada. Confirma el enlace en tu correo electrónico para entrar.', 'ok');
        }
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) return showToast('Correo o contraseña incorrectos.', 'error');

        $('authForm').reset();
        $('modal-auth').classList.remove('open');
        showToast('Sesión iniciada.', 'ok');
      }
    } catch {
      showToast('Error de red al autenticar.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = authMode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión';
    }
  }

  async function handleForgotPassword() {
    const email = $('authEmail').value.trim();
    if (!email) return showToast('Escribe primero tu correo electrónico arriba.', 'error');
    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });
    if (error) return showToast('No se pudo enviar el correo: ' + error.message, 'error');
    showToast('Te enviamos un enlace para restablecer tu contraseña.', 'ok');
  }

  async function saveAlias() {
    if (!currentUser) return;
    const nextAlias = $('accAliasInput').value.trim();
    if (nextAlias.length < 2) return showToast('El alias debe tener al menos 2 caracteres.', 'error');
    const check = validateTextSafety(nextAlias);
    if (!check.ok) return showToast(check.reason, 'error');

    const btn = $('saveAliasBtn');
    btn.disabled = true;
    const { error } = await db
      .from('perfiles')
      .upsert({ id: currentUser.id, alias: nextAlias }, { onConflict: 'id' });
    btn.disabled = false;

    if (error) return showToast('Error al actualizar alias: ' + error.message, 'error');
    currentProfile = { ...(currentProfile || { id: currentUser.id, rol: 'usuario' }), alias: nextAlias };
    updateAuthUI();
    showToast('Alias actualizado.', 'ok');
  }

  async function handleLogout() {
    savePendingAction(null);
    await db.auth.signOut();
    showToast('Sesión cerrada.', 'ok');
    setView('reviews');
  }

  // =========================================================================
  // CONTADOR PROPIO DE SUBIDAS EN GUAGUA (SUPABASE)
  // =========================================================================
  async function loadUserRides() {
    if (!db || !currentUser) {
      userRides = [];
      renderRidesUI();
      return;
    }

    const { data, error } = await db
      .from('contadores_viajes')
      .select('linea, veces, updated_at')
      .eq('user_id', currentUser.id)
      .order('veces', { ascending: false })
      .order('linea', { ascending: true });

    if (!error && data) {
      userRides = data;
      renderRidesUI();
    }
  }

  async function changeRideCount(lineaRaw, delta, { silent = false } = {}) {
    const linea = normalizeLinea(lineaRaw);
    if (!linea) return showToast('Indica un número de línea válido.', 'error');

    if (!currentUser) {
      savePendingAction({ type: 'ride', linea });
      openAuthModal(`Inicia sesión para llevar tu contador personal de la línea ${linea}.`);
      return;
    }

    const { data, error } = await db.rpc('sumar_viaje', { p_linea: linea, p_delta: delta });
    if (error) {
      if (!silent) showToast('No se pudo actualizar el contador: ' + error.message, 'error');
      return;
    }

    await loadUserRides();
    if (!silent) {
      showToast(
        delta > 0
          ? `+1 subida en la línea ${linea} (total: ${data}).`
          : (data > 0 ? `Línea ${linea} actualizada (${data}).` : `Línea ${linea} quitada del contador.`),
        'ok'
      );
    }
  }

  function renderRidesUI() {
    const total = userRides.reduce((acc, r) => acc + (r.veces || 0), 0);
    $('rideTotalCount').textContent = total;

    if (userRides.length) {
      const top = userRides[0];
      $('rideFavLine').textContent =
        `Has registrado ${total} ${total === 1 ? 'subida' : 'subidas'} en ${userRides.length} ${userRides.length === 1 ? 'línea' : 'líneas'}. Tu más usada: Línea ${top.linea} (${top.veces}).`;
    } else {
      $('rideFavLine').textContent = 'Lleva la cuenta personal de cuántas veces te subes a cada línea.';
    }

    const listEl = $('rideCounterList');
    if (!userRides.length) {
      listEl.innerHTML = '<div class="empty">Todavía no has sumado ninguna subida. Añade una línea arriba o publica una reseña.</div>';
    } else {
      listEl.innerHTML = userRides.map(item => {
        const route = getLineRoute(item.linea) || 'Línea de Tenerife';
        return `
          <div class="ride-row">
            <div class="ride-info">
              <span class="line-plate">${esc(item.linea)}</span>
              <span class="ride-route" title="${esc(route)}">${esc(route)}</span>
            </div>
            <div class="ride-steppers">
              <button type="button" class="ride-step-btn" data-ride-delta="-1" data-ride-linea="${esc(item.linea)}" aria-label="Restar una subida en línea ${esc(item.linea)}">−</button>
              <span class="ride-count">${item.veces}</span>
              <button type="button" class="ride-step-btn plus" data-ride-delta="1" data-ride-linea="${esc(item.linea)}" aria-label="Sumar una subida en línea ${esc(item.linea)}">+</button>
            </div>
          </div>
        `;
      }).join('');
    }

    updateSummaryRidesIndicator();
  }

  function updateSummaryRidesIndicator() {
    const labelEl = $('sumMyRidesLabel');
    const valEl = $('sumMyRidesVal');
    const btnEl = $('quickRidePlusBtn');

    if (activeLineFilter) {
      labelEl.textContent = `Tus subidas (${activeLineFilter})`;
      const found = userRides.find(r => r.linea === activeLineFilter);
      valEl.textContent = currentUser ? String(found ? found.veces : 0) : '—';
      btnEl.classList.remove('hidden');
    } else {
      labelEl.textContent = 'Tus subidas';
      const total = userRides.reduce((acc, r) => acc + (r.veces || 0), 0);
      valEl.textContent = currentUser ? String(total) : '—';
      btnEl.classList.add('hidden');
    }
  }

  // =========================================================================
  // INICIALIZACIÓN Y EVENTOS
  // =========================================================================
  async function init() {
    initCookies();
    initTheme();
    mountCategories();
    bindEvents();
    registerSW();

    const nowBtn = document.querySelector('#timeChips .chip[data-offset="0"]');
    setTripTimeOffset(0, nowBtn);

    await loadLineCatalog();
    await initAuth();

    if (!db) {
      $('reviewsGrid').innerHTML = '<div class="empty">No se pudo conectar con la base de datos. Comprueba tu conexión y recarga.</div>';
      return;
    }

    await refreshAll();
    appReady = true;
    consumePendingAction();
  }

  function registerSW() {
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function mountCategories() {
    Object.keys(CATEGORIES).forEach(key => {
      formState[key] = { score: 0, motivos: [] };
      $('mount-' + key).innerHTML = `
        <div class="rating-block">
          <div class="rating-top">
            <div>
              <span class="rating-label">${CATEGORIES[key].label}</span>
              <div class="mood-row">
                <span class="mood-tag" id="mood-${key}"></span>
                <button type="button" class="clear-rate" id="clear-${key}" data-clear-cat="${key}">Quitar</button>
              </div>
            </div>
            <div class="stars" id="stars-${key}">
              ${[1, 2, 3, 4, 5].map(n =>
                `<button type="button" class="star-btn" data-set-cat="${key}" data-score="${n}" aria-label="${n} estrellas en ${CATEGORIES[key].label}">★</button>`
              ).join('')}
            </div>
          </div>
          <div class="reasons-box" id="reasons-${key}">
            <div class="reasons-title">¿Por qué le pones esa nota? (puedes elegir varios)</div>
            <div class="chips" id="chips-${key}"></div>
          </div>
        </div>
      `;
    });
  }

  function bindEvents() {
    $('themeBtn').addEventListener('click', toggleTheme);
    $('openWriteBtn').addEventListener('click', openWriteModal);
    $('openWriteBtnRank').addEventListener('click', openWriteModal);
    $('openAuthBtn').addEventListener('click', () => { savePendingAction(null); openAuthModal(); });
    $('googleAuthBtn').addEventListener('click', handleGoogleLogin);
    $('userPillBtn').addEventListener('click', () => setView('account'));
    $('logoutBtn').addEventListener('click', handleLogout);
    $('saveAliasBtn').addEventListener('click', saveAlias);
    $('authForm').addEventListener('submit', handleAuthSubmit);
    $('forgotPassBtn').addEventListener('click', handleForgotPassword);
    $('refreshBtn').addEventListener('click', () => refreshAll(true));
    $('loadMoreBtn').addEventListener('click', () => fetchReviewsPage(false));
    $('btnSubmit').addEventListener('click', enviarResena);
    $('submitReportBtn').addEventListener('click', submitReport);

    // Contador personal de subidas
    $('quickRidePlusBtn').addEventListener('click', () => {
      if (activeLineFilter) changeRideCount(activeLineFilter, 1);
    });
    $('rideAddForm').addEventListener('submit', async e => {
      e.preventDefault();
      const raw = $('rideLineaInput').value;
      const norm = normalizeLinea(raw);
      if (!norm) return showToast('Escribe una línea de guagua (ej. 015).', 'error');
      await changeRideCount(norm, 1);
      $('rideLineaInput').value = '';
    });

    // Cookies
    $('bannerAcceptCookies').addEventListener('click', () => saveConsent(true));
    $('bannerMinCookies').addEventListener('click', () => saveConsent(false));
    $('bannerConfigCookies').addEventListener('click', () => openModal('cookies'));
    $('saveCookiePrefsBtn').addEventListener('click', () => saveConsent($('cookiePrefToggle').checked));
    $('acceptAllCookiesModalBtn').addEventListener('click', () => saveConsent(true));

    // Buscador y orden
    $('searchInput').addEventListener('input', () => {
      $('searchClear').classList.toggle('visible', $('searchInput').value.length > 0);
      renderReviewsGrid();
    });
    $('searchClear').addEventListener('click', () => {
      $('searchInput').value = '';
      $('searchClear').classList.remove('visible');
      renderReviewsGrid();
    });
    $('sortSelect').addEventListener('change', e => {
      activeSort = e.target.value;
      renderReviewsGrid();
    });

    // Inputs formulario
    $('linea').addEventListener('input', syncLineChips);
    $('fechaViaje').addEventListener('input', clearTimeChips);
    $('choferComentario').addEventListener('input', e => { $('count-chofer').textContent = `${e.target.value.length}/280`; });
    $('guaguaComentario').addEventListener('input', e => { $('count-guagua').textContent = `${e.target.value.length}/280`; });

    // Hover estrellas
    document.addEventListener('mouseover', e => {
      const btn = e.target.closest('.star-btn');
      if (!btn || !window.matchMedia('(hover: hover)').matches) return;
      const cat = btn.dataset.setCat;
      const n = Number(btn.dataset.score);
      document.querySelectorAll(`#stars-${cat} .star-btn`).forEach((b, i) => b.classList.toggle('preview', i < n));
    });
    document.addEventListener('mouseout', e => {
      const wrap = e.target.closest('.stars');
      if (wrap && !wrap.contains(e.relatedTarget)) {
        wrap.querySelectorAll('.star-btn').forEach(b => b.classList.remove('preview'));
      }
    });

    // Delegación central de clics
    document.addEventListener('click', e => {
      const t = e.target;

      const viewTab = t.closest('[data-view]');
      if (viewTab) return setView(viewTab.dataset.view);

      const authTab = t.closest('[data-auth-mode]');
      if (authTab) return setAuthMode(authTab.dataset.authMode);

      const stripLine = t.closest('[data-strip-line]');
      if (stripLine) {
        activeLineFilter = stripLine.dataset.stripLine;
        renderLineStrip();
        updateSummaryRidesIndicator();
        if (activeView !== 'reviews') setView('reviews');
        loadSummaryStats();
        fetchReviewsPage(true);
        return;
      }

      const moodBtn = t.closest('[data-mood]');
      if (moodBtn) {
        activeMoodFilter = moodBtn.dataset.mood;
        document.querySelectorAll('[data-mood]').forEach(b => b.classList.toggle('active', b.dataset.mood === activeMoodFilter));
        renderReviewsGrid();
        return;
      }

      const pickLine = t.closest('[data-pick-line]');
      if (pickLine) {
        $('linea').value = pickLine.dataset.pickLine;
        return syncLineChips();
      }

      const offsetChip = t.closest('[data-offset]');
      if (offsetChip) return setTripTimeOffset(Number(offsetChip.dataset.offset), offsetChip);

      const accBtn = t.closest('[data-acc]');
      if (accBtn) {
        const el = $(accBtn.dataset.acc);
        const open = el.classList.toggle('open');
        accBtn.setAttribute('aria-expanded', String(open));
        return;
      }

      const starBtn = t.closest('[data-set-cat]');
      if (starBtn) return setScore(starBtn.dataset.setCat, Number(starBtn.dataset.score));

      const clearBtn = t.closest('[data-clear-cat]');
      if (clearBtn) return clearScore(clearBtn.dataset.clearCat);

      const reasonBtn = t.closest('[data-reason-cat]');
      if (reasonBtn) return selectReason(reasonBtn.dataset.reasonCat, reasonBtn);

      const rideBtn = t.closest('[data-ride-delta]');
      if (rideBtn) return changeRideCount(rideBtn.dataset.rideLinea, Number(rideBtn.dataset.rideDelta));

      const shareBtn = t.closest('[data-share-type]');
      if (shareBtn) return handleShare(shareBtn.dataset.shareType, shareBtn.dataset.reviewId);

      const reportBtn = t.closest('[data-report-id]');
      if (reportBtn) return openReportModal(reportBtn.dataset.reportId);

      const delBtn = t.closest('[data-delete-id]');
      if (delBtn) return deleteOwnReview(delBtn.dataset.deleteId);

      const rankRow = t.closest('[data-rank-linea]');
      if (rankRow) {
        activeLineFilter = rankRow.dataset.rankLinea;
        renderLineStrip();
        updateSummaryRidesIndicator();
        setView('reviews');
        loadSummaryStats();
        fetchReviewsPage(true);
        return;
      }

      const openMod = t.closest('[data-open-modal]');
      if (openMod) {
        if (openMod.dataset.openModal === 'auth') {
          savePendingAction(null);
          return openAuthModal();
        }
        return openModal(openMod.dataset.openModal);
      }

      if (t.closest('[data-close-modal]') || t.classList.contains('modal-backdrop')) {
        savePendingAction(null);
        closeAllModals();
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        savePendingAction(null);
        closeAllModals();
      }
    });
  }

  // =========================================================================
  // VISTAS Y FORMULARIO (CON ELECCIÓN MÚLTIPLE DE MOTIVOS)
  // =========================================================================
  function setView(view) {
    if (view === 'account' && !currentUser) {
      savePendingAction(null);
      openAuthModal('Inicia sesión para ver tu cuenta, tu contador de viajes y tus reseñas.');
      return;
    }
    activeView = view;
    $('view-reviews').classList.toggle('active', view === 'reviews');
    $('view-ranking').classList.toggle('active', view === 'ranking');
    $('view-account').classList.toggle('active', view === 'account');
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));

    if (view === 'ranking') renderRanking();
    if (view === 'account') {
      loadUserRides();
      loadMyReviews();
    }
  }

  function openWriteModal() {
    if (!currentUser) {
      savePendingAction({ type: 'write' });
      openAuthModal('Inicia sesión con Google o con tu correo para publicar una reseña.');
      return;
    }
    updateWriteAuthBanner();
    if (activeLineFilter && !$('linea').value) {
      $('linea').value = activeLineFilter;
      syncLineChips();
    }
    openModal('write');
  }

  function setTripTimeOffset(minutesAgo, btnEl) {
    const d = new Date(Date.now() - minutesAgo * 60000);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    $('fechaViaje').value = local.toISOString().slice(0, 16);
    clearTimeChips();
    if (btnEl) btnEl.classList.add('selected');
  }

  function clearTimeChips() {
    document.querySelectorAll('#timeChips .chip').forEach(c => c.classList.remove('selected'));
  }

  function syncLineChips() {
    const raw = $('linea').value.trim();
    const cur = normalizeLinea(raw);
    document.querySelectorAll('#quickLines .chip').forEach(c => {
      c.classList.toggle('selected', c.dataset.pickLine === cur);
    });

    const route = getLineRoute(cur);
    const unifiedNote = (raw && cur && raw.toUpperCase() !== cur) ? `Unificada como ${cur}` : '';
    if (route && unifiedNote) {
      $('lineaRouteHint').textContent = `${unifiedNote} · ${route}`;
    } else if (route) {
      $('lineaRouteHint').textContent = `Recorrido: ${route}`;
    } else if (unifiedNote) {
      $('lineaRouteHint').textContent = unifiedNote;
    } else {
      $('lineaRouteHint').textContent = '';
    }
  }

  function setScore(key, score) {
    formState[key].score = score;
    formState[key].motivos = [];

    document.querySelectorAll(`#stars-${key} .star-btn`).forEach((btn, idx) => {
      btn.classList.remove('preview');
      btn.classList.toggle('active', idx < score);
    });

    const moodEl = $(`mood-${key}`);
    moodEl.textContent = MOOD_LABELS[score].text;
    moodEl.className = 'mood-tag ' + MOOD_LABELS[score].cls;
    $(`clear-${key}`).classList.add('visible');

    const tier = score <= 2 ? 'bajo' : score === 3 ? 'medio' : 'alto';
    $(`chips-${key}`).innerHTML = CATEGORIES[key].reasons[tier].map(opt =>
      `<button type="button" class="chip" data-reason-cat="${key}">${esc(opt)}</button>`
    ).join('');

    $(`reasons-${key}`).classList.add('visible');
    updateBadges();
  }

  function clearScore(key) {
    formState[key] = { score: 0, motivos: [] };
    document.querySelectorAll(`#stars-${key} .star-btn`).forEach(b => b.classList.remove('active', 'preview'));
    $(`reasons-${key}`).classList.remove('visible');
    $(`mood-${key}`).textContent = '';
    $(`clear-${key}`).classList.remove('visible');
    updateBadges();
  }

  function selectReason(key, btn) {
    const val = btn.textContent;
    const list = formState[key].motivos;
    const idx = list.indexOf(val);
    if (idx === -1) {
      list.push(val);
      btn.classList.add('selected');
    } else {
      list.splice(idx, 1);
      btn.classList.remove('selected');
    }
  }

  function updateBadges() {
    const cCount = (formState.chofer_amabilidad.score > 0 ? 1 : 0) + (formState.chofer_conduccion.score > 0 ? 1 : 0);
    const gCount = (formState.guagua_limpieza.score > 0 ? 1 : 0) + (formState.guagua_accesibilidad.score > 0 ? 1 : 0) + (formState.guagua_mantenimiento.score > 0 ? 1 : 0);
    $('badge-chofer').textContent = `${cCount}/2`;
    $('badge-chofer').classList.toggle('filled', cCount > 0);
    $('badge-guagua').textContent = `${gCount}/3`;
    $('badge-guagua').classList.toggle('filled', gCount > 0);
  }

  function resetForm() {
    $('linea').value = '';
    $('sentido').value = '';
    $('numGuagua').value = '';
    $('choferComentario').value = '';
    $('guaguaComentario').value = '';
    $('count-chofer').textContent = '0/280';
    $('count-guagua').textContent = '0/280';
    $('addRideCheckbox').checked = true;
    syncLineChips();
    const nowBtn = document.querySelector('#timeChips .chip[data-offset="0"]');
    setTripTimeOffset(0, nowBtn);
    Object.keys(CATEGORIES).forEach(clearScore);
  }

  // =========================================================================
  // CARGA EN SERVIDOR: RANKING SQL, ESTADÍSTICAS Y PAGINACIÓN
  // =========================================================================
  async function refreshAll(manual = false) {
    await Promise.all([
      loadRankingFromServer(),
      loadSummaryStats(),
      fetchReviewsPage(true),
      currentUser ? loadUserRides() : Promise.resolve()
    ]);
    if (manual) showToast('Datos actualizados.', 'ok');
  }

  async function loadRankingFromServer() {
    if (!db) return;
    const { data, error } = await db.from('ranking_lineas').select('*');
    if (!error && data) {
      rankingData = data;
      renderLineStrip();
      if (activeView === 'ranking') renderRanking();
    }
  }

  async function loadSummaryStats() {
    if (!db) return;
    $('sumContext').textContent = activeLineFilter
      ? `Línea ${activeLineFilter} · Tenerife`
      : 'Tenerife · Todas las líneas';
    $('sumRoute').textContent = activeLineFilter
      ? (getLineRoute(activeLineFilter) || 'Línea interurbana de Tenerife')
      : 'Datos en directo de la comunidad';

    let query = db
      .from('resenas')
      .select('chofer_amabilidad,chofer_conduccion,guagua_limpieza,guagua_accesibilidad,guagua_mantenimiento')
      .eq('visible', true);

    if (activeLineFilter) query = query.eq('linea', activeLineFilter);

    const { data, error } = await query;
    if (error || !data) return;

    const buckets = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sumAll = 0, nAll = 0, sumC = 0, nC = 0, sumG = 0, nG = 0;

    data.forEach(r => {
      const s = getReviewScores(r);
      if (s.overall !== null) {
        sumAll += s.overall;
        nAll++;
        buckets[Math.min(5, Math.max(1, Math.round(s.overall)))]++;
      }
      if (s.chofer !== null) { sumC += s.chofer; nC++; }
      if (s.guagua !== null) { sumG += s.guagua; nG++; }
    });

    $('bigAvg').textContent = nAll ? fmtES(sumAll / nAll) : '—';
    $('totalRatingsLabel').textContent = `${data.length} ${data.length === 1 ? 'valoración' : 'valoraciones'}`;
    $('avgChofer').innerHTML = nC ? `${fmtES(sumC / nC)} <span>★</span>` : '—';
    $('avgGuagua').innerHTML = nG ? `${fmtES(sumG / nG)} <span>★</span>` : '—';

    $('histogramRows').innerHTML = [5, 4, 3, 2, 1].map(star => {
      const pct = nAll ? Math.round((buckets[star] / nAll) * 100) : 0;
      return `
        <div class="hist-row">
          <span class="hist-lbl">${star} ★</span>
          <div class="hist-track"><div class="hist-fill" style="width:${pct}%"></div></div>
          <span class="hist-cnt">${buckets[star]}</span>
        </div>
      `;
    }).join('');

    updateSummaryRidesIndicator();
  }

  async function fetchReviewsPage(reset = false) {
    if (!db) return;
    if (reset) {
      currentOffset = 0;
      loadedReviews = [];
      $('reviewsGrid').innerHTML = '<div class="empty">Cargando valoraciones...</div>';
    } else {
      $('loadMoreBtn').disabled = true;
      $('loadMoreBtn').textContent = 'Cargando...';
    }

    let query = db
      .from('resenas')
      .select('*')
      .eq('visible', true)
      .order('created_at', { ascending: false })
      .range(currentOffset, currentOffset + PAGE_SIZE);

    if (activeLineFilter) query = query.eq('linea', activeLineFilter);

    const { data, error } = await query;
    $('loadMoreBtn').disabled = false;
    $('loadMoreBtn').textContent = 'Cargar más reseñas';

    if (error) {
      if (reset) $('reviewsGrid').innerHTML = `<div class="empty">Error al cargar: ${esc(error.message)}</div>`;
      return;
    }

    const rows = data || [];
    hasMore = rows.length > PAGE_SIZE;
    const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
    loadedReviews = reset ? page : [...loadedReviews, ...page];
    currentOffset += page.length;

    $('loadMoreWrap').classList.toggle('hidden', !hasMore);
    renderReviewsGrid();
  }

  async function loadMyReviews() {
    if (!db || !currentUser) return;
    const grid = $('myReviewsGrid');
    grid.innerHTML = '<div class="empty">Cargando tus reseñas...</div>';

    const { data, error } = await db
      .from('resenas')
      .select('*')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false });

    if (error) {
      grid.innerHTML = `<div class="empty">Error: ${esc(error.message)}</div>`;
      return;
    }

    const list = data || [];
    $('accCount').textContent = list.length;
    if (!list.length) {
      grid.innerHTML = '<div class="empty">Aún no has publicado ninguna reseña con tu cuenta.</div>';
      return;
    }
    grid.innerHTML = list.map(r => renderReviewCard(r, true)).join('');
  }

  // =========================================================================
  // PUBLICAR, ELIMINAR Y REPORTAR RESEÑAS
  // =========================================================================
  async function enviarResena() {
    if (!db) return showToast('Sin conexión con el servidor.', 'error');

    if (!currentUser) {
      savePendingAction({ type: 'write' });
      openAuthModal('Debes iniciar sesión para publicar una reseña.');
      return;
    }

    const lastPost = Number(safeGet(KEY_LAST_POST) || 0);
    const remaining = Math.ceil((COOLDOWN_MS - (Date.now() - lastPost)) / 1000);
    if (remaining > 0) return showToast(`Espera ${remaining} s antes de publicar otra reseña.`, 'error');

    const lineaRaw = $('linea').value;
    const linea = normalizeLinea(lineaRaw);
    const sentido = $('sentido').value.trim();
    const numGuagua = $('numGuagua').value.trim().replace(/[^a-zA-Z0-9-]/g, '').slice(0, 8);
    const choferComentario = $('choferComentario').value.trim();
    const guaguaComentario = $('guaguaComentario').value.trim();
    const fechaViajeVal = $('fechaViaje').value;
    const shouldAddRide = $('addRideCheckbox').checked;
    const totalScores = Object.values(formState).filter(s => s.score > 0).length;

    if (!linea) return showToast('Indica la línea de guagua.', 'error');
    if (!fechaViajeVal) return showToast('Indica la fecha y hora del viaje.', 'error');

    const fechaDate = new Date(fechaViajeVal);
    if (isNaN(fechaDate.getTime())) return showToast('La fecha del viaje no es válida.', 'error');
    if (fechaDate.getTime() > Date.now() + 5 * 60000) return showToast('La hora del viaje no puede ser en el futuro.', 'error');
    if (totalScores === 0) return showToast('Puntúa al menos una categoría en Chófer o Guagua.', 'error');

    const failed = [
      validateTextSafety(lineaRaw, { allowShortCode: true }),
      validateTextSafety(sentido),
      validateTextSafety(numGuagua, { allowShortCode: true }),
      validateTextSafety(choferComentario),
      validateTextSafety(guaguaComentario)
    ].find(c => !c.ok);
    if (failed) return showToast(failed.reason, 'error');

    const btn = $('btnSubmit');
    btn.disabled = true;
    btn.textContent = 'Publicando...';

    const joinMotivos = key => formState[key].motivos.length ? formState[key].motivos.join(' · ') : null;

    const payload = {
      linea,
      sentido: sentido || null,
      num_guagua: numGuagua || null,
      fecha_hora_viaje: fechaDate.toISOString(),
      user_id: currentUser.id,
      autor_alias: currentProfile?.alias || 'Viajero',
      visible: true,
      reportes_count: 0,
      chofer_amabilidad: formState.chofer_amabilidad.score || null,
      chofer_amabilidad_motivo: joinMotivos('chofer_amabilidad'),
      chofer_conduccion: formState.chofer_conduccion.score || null,
      chofer_conduccion_motivo: joinMotivos('chofer_conduccion'),
      chofer_comentario: choferComentario || null,
      guagua_limpieza: formState.guagua_limpieza.score || null,
      guagua_limpieza_motivo: joinMotivos('guagua_limpieza'),
      guagua_accesibilidad: formState.guagua_accesibilidad.score || null,
      guagua_accesibilidad_motivo: joinMotivos('guagua_accesibilidad'),
      guagua_mantenimiento: formState.guagua_mantenimiento.score || null,
      guagua_mantenimiento_motivo: joinMotivos('guagua_mantenimiento'),
      guagua_comentario: guaguaComentario || null
    };

    try {
      const { error } = await db.from('resenas').insert([payload]);
      if (error) {
        const msg = error.message && error.message.includes('Espera 30 segundos')
          ? 'Espera 30 segundos antes de publicar otra reseña.'
          : 'Error al guardar: ' + error.message;
        return showToast(msg, 'error');
      }

      if (shouldAddRide) {
        await db.rpc('sumar_viaje', { p_linea: linea, p_delta: 1 });
      }

      safeSet(KEY_LAST_POST, String(Date.now()));
      resetForm();
      closeAllModals();
      showToast(shouldAddRide ? `Reseña publicada y +1 subida en línea ${linea}.` : 'Reseña publicada correctamente.', 'ok');
      await refreshAll();
      if (activeView === 'account') loadMyReviews();
    } catch {
      showToast('Error de red. Comprueba tu conexión.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Publicar reseña';
    }
  }

  async function deleteOwnReview(id) {
    if (!currentUser) return;
    if (!window.confirm('¿Seguro que quieres eliminar esta reseña definitivamente?')) return;

    const { error } = await db.from('resenas').delete().eq('id', id);
    if (error) return showToast('No se pudo eliminar: ' + error.message, 'error');

    showToast('Reseña eliminada.', 'ok');
    await refreshAll();
    if (activeView === 'account') loadMyReviews();
  }

  function getReportedIds() {
    try { return JSON.parse(safeGet(KEY_REPORTED) || '[]'); } catch { return []; }
  }

  function openReportModal(reviewId) {
    if (!currentUser) {
      savePendingAction({ type: 'report', id: reviewId });
      openAuthModal('Inicia sesión para reportar contenido inapropiado.');
      return;
    }
    const r = loadedReviews.find(item => String(item.id) === String(reviewId));
    if (!r) return;
    if (getReportedIds().includes(String(r.id))) {
      return showToast('Ya enviaste un reporte sobre esta reseña.', 'error');
    }
    activeReportId = r.id;
    $('reportSummary').textContent = `Reseña #${r.id} · Línea ${r.linea} (${formatFullDate(r.created_at)})`;
    openModal('report');
  }

  async function submitReport() {
    if (!db || !activeReportId) return;
    if (!currentUser) {
      savePendingAction({ type: 'report', id: activeReportId });
      return openAuthModal('Debes iniciar sesión para reportar una reseña.');
    }

    const motivo = $('reportReasonSelect').value;
    const btn = $('submitReportBtn');
    btn.disabled = true;
    btn.textContent = 'Enviando...';

    const { error } = await db.from('reportes').insert([{
      resena_id: activeReportId,
      motivo,
      user_id: currentUser.id
    }]);

    btn.disabled = false;
    btn.textContent = 'Enviar reporte';

    if (error) {
      if (error.code === '23505') {
        closeAllModals();
        return showToast('Ya habías reportado esta reseña anteriormente.', 'error');
      }
      return showToast('Error al reportar: ' + error.message, 'error');
    }

    const prev = getReportedIds();
    prev.push(String(activeReportId));
    safeSet(KEY_REPORTED, JSON.stringify(prev.slice(-100)));
    closeAllModals();
    showToast('Reporte enviado. Gracias por cuidar la comunidad.', 'ok');
    await refreshAll();
  }

  // =========================================================================
  // RENDERIZADO
  // =========================================================================
  function getReviewScores(r) {
    const valid = v => typeof v === 'number' && v >= 1 && v <= 5;
    const chofer = [r.chofer_amabilidad, r.chofer_conduccion].filter(valid);
    const guagua = [r.guagua_limpieza, r.guagua_accesibilidad, r.guagua_mantenimiento].filter(valid);
    const all = [...chofer, ...guagua];
    const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
    return { overall: avg(all), chofer: avg(chofer), guagua: avg(guagua) };
  }

  function fmtES(num) {
    return Number(num).toFixed(1).replace('.', ',');
  }

  function renderLineStrip() {
    const counts = {};
    let total = 0;
    rankingData.forEach(item => {
      const k = normalizeLinea(item.linea);
      counts[k] = (counts[k] || 0) + item.total_resenas;
      total += item.total_resenas;
    });

    const lines = [...new Set([...DEFAULT_LINES, ...Object.keys(counts)])];
    const allBtn = `
      <button type="button" class="line-btn ${activeLineFilter === '' ? 'active' : ''}" data-strip-line="">
        Todas <span class="l-cnt">${total}</span>
      </button>
    `;

    $('lineStrip').innerHTML = `<span class="strip-label">Líneas</span>` + allBtn + lines.map(l => `
      <button type="button" class="line-btn ${activeLineFilter === l ? 'active' : ''}" data-strip-line="${esc(l)}">
        ${esc(l)} <span class="l-cnt">${counts[l] || 0}</span>
      </button>
    `).join('');
  }

  function renderReviewsGrid() {
    const rawQ = $('searchInput').value.trim();
    const q = rawQ.toLowerCase();
    const normQ = normalizeLinea(rawQ).toLowerCase();

    let list = loadedReviews.filter(r => {
      if (q) {
        const lNorm = normalizeLinea(r.linea).toLowerCase();
        const hit = lNorm.includes(q) ||
          (normQ && lNorm === normQ) ||
          getLineRoute(r.linea).toLowerCase().includes(q) ||
          (r.sentido && r.sentido.toLowerCase().includes(q)) ||
          (r.num_guagua && r.num_guagua.toLowerCase().includes(q)) ||
          (r.chofer_comentario && r.chofer_comentario.toLowerCase().includes(q)) ||
          (r.guagua_comentario && r.guagua_comentario.toLowerCase().includes(q));
        if (!hit) return false;
      }
      const avg = getReviewScores(r).overall;
      if (activeMoodFilter === 'top') return avg !== null && avg >= 4;
      if (activeMoodFilter === 'low') return avg !== null && avg <= 2.5;
      return true;
    });

    if (activeSort === 'highest') {
      list = [...list].sort((a, b) => (getReviewScores(b).overall || 0) - (getReviewScores(a).overall || 0));
    } else if (activeSort === 'lowest') {
      list = [...list].sort((a, b) => (getReviewScores(a).overall || 9) - (getReviewScores(b).overall || 9));
    }

    const grid = $('reviewsGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="empty">Todavía no hay reseñas para esta selección. Pulsa «+ Valorar» para estrenarla.</div>';
      return;
    }
    grid.innerHTML = list.map(r => renderReviewCard(r, false)).join('');
  }

  function renderReviewCard(r, isAccountView) {
    const s = getReviewScores(r);
    const linea = normalizeLinea(r.linea) || r.linea;
    const rounded = s.overall !== null ? Math.min(5, Math.max(1, Math.round(s.overall))) : 0;

    const firstRaw = r.chofer_amabilidad_motivo || r.chofer_conduccion_motivo ||
      r.guagua_limpieza_motivo || r.guagua_mantenimiento_motivo ||
      r.guagua_accesibilidad_motivo || '';
    const headline = firstRaw ? firstRaw.split(' · ')[0] : 'Valoración de trayecto';

    const routeName = getLineRoute(linea);
    const submeta = [
      r.sentido || routeName || null,
      r.num_guagua ? `Bus #${r.num_guagua}` : null
    ].filter(Boolean).join(' · ') || 'Trayecto interurbano';

    const hasChofer = r.chofer_amabilidad || r.chofer_conduccion;
    const hasGuagua = r.guagua_limpieza || r.guagua_accesibilidad || r.guagua_mantenimiento;
    const canDelete = currentUser && (currentUser.id === r.user_id || currentProfile?.rol === 'admin');
    const authorDisplay = r.autor_alias ? `@${esc(r.autor_alias)}` : 'Invitado';

    return `
      <article class="review-card">
        <div class="rc-top">
          <div class="rc-route">
            <span class="line-plate">${esc(linea)}</span>
            <div>
              <div class="rc-headline">${esc(headline)}</div>
              <div class="rc-submeta">${esc(submeta)}</div>
            </div>
          </div>
          <div class="rc-score-col">
            <div class="rc-stars" aria-label="${rounded} de 5 estrellas">
              ${'★'.repeat(rounded)}<span class="empty-star">${'★'.repeat(5 - rounded)}</span>
            </div>
            <div class="rc-date">Viaje ${formatFullDate(r.fecha_hora_viaje)}</div>
          </div>
        </div>

        <div class="rc-body">
          ${r.chofer_comentario ? `<p class="rc-comment"><strong>Chófer:</strong> ${esc(r.chofer_comentario)}</p>` : ''}
          ${r.guagua_comentario ? `<p class="rc-comment"><strong>Guagua:</strong> ${esc(r.guagua_comentario)}</p>` : ''}

          ${(hasChofer || hasGuagua) ? `
            <div class="rc-breakdown ${hasChofer && hasGuagua ? 'two' : ''}">
              ${hasChofer ? `
                <div class="rc-group">
                  <div class="rc-group-title">Chófer</div>
                  ${detailRow('Amabilidad', r.chofer_amabilidad, r.chofer_amabilidad_motivo)}
                  ${detailRow('Conducción', r.chofer_conduccion, r.chofer_conduccion_motivo)}
                </div>
              ` : ''}
              ${hasGuagua ? `
                <div class="rc-group">
                  <div class="rc-group-title">Guagua</div>
                  ${detailRow('Limpieza', r.guagua_limpieza, r.guagua_limpieza_motivo)}
                  ${detailRow('Accesibilidad', r.guagua_accesibilidad, r.guagua_accesibilidad_motivo)}
                  ${detailRow('Mantenimiento', r.guagua_mantenimiento, r.guagua_mantenimiento_motivo)}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>

        <div class="rc-foot">
          <div class="rc-author-line">
            <span class="author-badge">${authorDisplay}</span>
            <span>· ${timeAgo(r.created_at)}</span>
            ${r.visible === false ? '<span class="hidden-badge">En revisión</span>' : ''}
          </div>
          <div class="rc-actions">
            ${!isAccountView ? `
              <button type="button" class="rc-link" data-share-type="whatsapp" data-review-id="${esc(r.id)}">WhatsApp</button>
              <button type="button" class="rc-link" data-share-type="x" data-review-id="${esc(r.id)}">X</button>
              <button type="button" class="rc-link" data-share-type="instagram" data-review-id="${esc(r.id)}">Story IG</button>
            ` : ''}
            ${canDelete
              ? `<button type="button" class="rc-link danger" data-delete-id="${esc(r.id)}">Eliminar</button>`
              : `<button type="button" class="rc-link danger" data-report-id="${esc(r.id)}">Reportar</button>`
            }
          </div>
        </div>
      </article>
    `;
  }

  function detailRow(label, score, motivo) {
    if (!score) return '';
    const reasons = motivo ? String(motivo).split(' · ').filter(Boolean) : [];
    const tagsHtml = reasons.length
      ? `<div class="rc-reason-tags">${reasons.map(m => `<span class="rc-reason-tag">${esc(m)}</span>`).join('')}</div>`
      : '';
    return `
      <div class="rc-item">
        <div style="min-width:0;">
          <span>${label}</span>
          ${tagsHtml}
        </div>
        <span class="rc-item-val">${score}/5 ★</span>
      </div>
    `;
  }

  function renderRanking() {
    const container = $('rankingContainer');
    if (!rankingData.length) {
      container.innerHTML = '<div class="empty">Publica la primera valoración para activar el ranking de líneas.</div>';
      return;
    }

    container.innerHTML = `
      <div class="rank-table">
        <div class="rank-row head">
          <span>Pos</span>
          <span>Línea y recorrido</span>
          <span>Media</span>
          <span>Chófer</span>
          <span>Guagua</span>
          <span style="text-align:right;">Detalle</span>
        </div>
        ${rankingData.map((l, idx) => {
          const code = normalizeLinea(l.linea) || l.linea;
          const cPct = l.media_chofer ? Math.round((Number(l.media_chofer) / 5) * 100) : 0;
          const gPct = l.media_guagua ? Math.round((Number(l.media_guagua) / 5) * 100) : 0;
          const route = getLineRoute(code);
          return `
            <div class="rank-row" data-rank-linea="${esc(code)}">
              <span class="rank-pos ${idx === 0 ? 'top1' : ''}">#${idx + 1}</span>
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="line-plate">${esc(code)}</span>
                  <span class="mono" style="font-size:0.73rem;color:var(--muted);">${l.total_resenas} ${l.total_resenas === 1 ? 'reseña' : 'reseñas'}</span>
                </div>
                ${route ? `<div class="rank-route-name">${esc(route)}</div>` : ''}
              </div>
              <span class="rank-score">${fmtES(l.media_global)} <span>★</span></span>
              <div class="rbar-wrap">
                <div class="rbar-lbl"><span>Chófer</span><span class="mono">${l.media_chofer ? fmtES(l.media_chofer) : '—'}</span></div>
                <div class="rbar-track"><div class="rbar-fill" style="width:${cPct}%;"></div></div>
              </div>
              <div class="rbar-wrap">
                <div class="rbar-lbl"><span>Guagua</span><span class="mono">${l.media_guagua ? fmtES(l.media_guagua) : '—'}</span></div>
                <div class="rbar-track"><div class="rbar-fill" style="width:${gPct}%;"></div></div>
              </div>
              <span class="rank-go">Ver reseñas →</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // =========================================================================
  // COMPARTIR WHATSAPP, X E INSTAGRAM STORY (PNG 1080x1920)
  // =========================================================================
  function buildShareText(r) {
    const s = getReviewScores(r);
    const linea = normalizeLinea(r.linea) || r.linea;
    const parts = [`ChachoLaGuagua · Línea ${linea}`];
    if (s.overall !== null) parts[0] += ` (${fmtES(s.overall)}/5 ★)`;
    const route = r.sentido || getLineRoute(linea);
    if (route) parts.push(`Trayecto: ${route}`);
    if (s.chofer !== null) parts.push(`Chófer: ${fmtES(s.chofer)} ★`);
    if (s.guagua !== null) parts.push(`Guagua: ${fmtES(s.guagua)} ★`);
    const note = r.chofer_comentario || r.guagua_comentario;
    if (note) parts.push(`"${note.slice(0, 110)}"`);
    const url = window.location.href.startsWith('http') ? window.location.href.split('#')[0] : '';
    if (url) parts.push(`Valora tu trayecto en Tenerife: ${url}`);
    return parts.join('\n');
  }

  async function handleShare(type, reviewId) {
    const r = loadedReviews.find(item => String(item.id) === String(reviewId));
    if (!r) return;
    const text = buildShareText(r);
    const linea = normalizeLinea(r.linea) || r.linea;

    if (type === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
      return;
    }
    if (type === 'x') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
      return;
    }
    if (type === 'instagram') {
      try {
        const blob = await createStoryImage(r);
        const fileName = `chacholaguagua-linea-${linea}.png`;
        const file = new File([blob], fileName, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: `ChachoLaGuagua · Línea ${linea}` });
          return;
        }
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
        await copyText(text);
        showToast('Tarjeta descargada (1080×1920) para Instagram Stories.', 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        showToast('No se pudo generar la tarjeta para Instagram.', 'error');
      }
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text).split(/\s+/);
    let line = '', count = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        count++;
        if (count >= maxLines) {
          ctx.fillText(line.slice(0, -1) + '…', x, y);
          return y + lineHeight;
        }
        ctx.fillText(line, x, y);
        line = words[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
    return y + lineHeight;
  }

  function createStoryImage(r) {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      const s = getReviewScores(r);
      const linea = normalizeLinea(r.linea) || r.linea;

      ctx.fillStyle = '#F6F5F0';
      ctx.fillRect(0, 0, 1080, 1920);
      ctx.fillStyle = '#008F39';
      ctx.fillRect(0, 0, 1080, 210);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 52px "IBM Plex Sans", sans-serif';
      ctx.fillText('ChachoLaGuagua', 84, 114);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '600 28px "IBM Plex Mono", monospace';
      ctx.fillText('TENERIFE · VALORACIÓN DE TRAYECTO', 84, 160);

      drawRoundedRect(ctx, 84, 286, 912, 1340, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#DDD9CE';
      ctx.stroke();

      drawRoundedRect(ctx, 140, 344, 260, 96, 14);
      ctx.fillStyle = '#008F39';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 50px "IBM Plex Mono", monospace';
      ctx.fillText(`L·${linea}`, 176, 409);

      const big = s.overall !== null ? fmtES(s.overall) : '—';
      ctx.fillStyle = '#171A17';
      ctx.font = '700 92px "IBM Plex Sans", sans-serif';
      ctx.fillText(big, 710, 424);
      ctx.fillStyle = '#D98A00';
      ctx.font = '700 58px "IBM Plex Sans", sans-serif';
      ctx.fillText('★', 874, 418);

      ctx.fillStyle = '#5E635E';
      ctx.font = '600 28px "IBM Plex Mono", monospace';
      const meta = [
        `VIAJE ${formatFullDate(r.fecha_hora_viaje)}`,
        r.num_guagua ? `BUS #${r.num_guagua}` : null
      ].filter(Boolean).join('  ·  ');
      ctx.fillText(meta, 140, 502);

      const routeTxt = r.sentido || getLineRoute(linea);
      if (routeTxt) {
        ctx.fillStyle = '#171A17';
        ctx.font = '600 30px "IBM Plex Sans", sans-serif';
        ctx.fillText(routeTxt.slice(0, 44), 140, 554);
      }

      ctx.fillStyle = '#DDD9CE';
      ctx.fillRect(140, 594, 800, 2);

      let y = 668;
      const drawGroup = (title, items, comment) => {
        const active = items.filter(i => i.score);
        if (!active.length && !comment) return;
        ctx.fillStyle = '#008F39';
        ctx.font = '700 28px "IBM Plex Mono", monospace';
        ctx.fillText(title.toUpperCase(), 140, y);
        y += 48;

        active.forEach(item => {
          ctx.fillStyle = '#171A17';
          ctx.font = '600 32px "IBM Plex Sans", sans-serif';
          ctx.fillText(item.label, 140, y);
          ctx.fillStyle = '#D98A00';
          ctx.font = '700 32px "IBM Plex Mono", monospace';
          ctx.fillText(`${item.score}/5 ★`, 790, y);
          y += 38;
          if (item.motivo) {
            ctx.fillStyle = '#5E635E';
            ctx.font = '500 25px "IBM Plex Sans", sans-serif';
            y = wrapCanvasText(ctx, item.motivo, 140, y, 790, 32, 2);
            y += 10;
          } else {
            y += 10;
          }
        });

        if (comment) {
          ctx.fillStyle = '#171A17';
          ctx.font = '400 28px "IBM Plex Sans", sans-serif';
          y = wrapCanvasText(ctx, `"${comment}"`, 140, y + 4, 790, 38, 3);
        }
        y += 32;
      };

      drawGroup('Chófer', [
        { label: 'Amabilidad', score: r.chofer_amabilidad, motivo: r.chofer_amabilidad_motivo },
        { label: 'Conducción', score: r.chofer_conduccion, motivo: r.chofer_conduccion_motivo }
      ], r.chofer_comentario);

      drawGroup('Guagua', [
        { label: 'Limpieza', score: r.guagua_limpieza, motivo: r.guagua_limpieza_motivo },
        { label: 'Accesibilidad', score: r.guagua_accesibilidad, motivo: r.guagua_accesibilidad_motivo },
        { label: 'Mantenimiento', score: r.guagua_mantenimiento, motivo: r.guagua_mantenimiento_motivo }
      ], r.guagua_comentario);

      const host = window.location.host || 'chacholaguagua.netlify.app';
      ctx.fillStyle = '#5E635E';
      ctx.font = '600 28px "IBM Plex Mono", monospace';
      ctx.fillText(host, 84, 1742);
      ctx.font = '500 24px "IBM Plex Sans", sans-serif';
      ctx.fillText('Iniciativa ciudadana independiente · Tenerife', 84, 1786);

      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Error PNG')), 'image/png');
    });
  }

  // =========================================================================
  // MODALES Y UTILIDADES
  // =========================================================================
  function openModal(name) {
    closeAllModals();
    if (name === 'cookies') {
      const c = getConsent();
      $('cookiePrefToggle').checked = c ? c.preferences : true;
    }
    const el = $('modal-' + name);
    if (el) el.classList.add('open');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
  }

  function formatFullDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  }

  function timeAgo(iso) {
    if (!iso) return '';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'ahora mismo';
    if (mins < 60) return `hace ${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `hace ${hrs} h`;
    return `hace ${Math.floor(hrs / 24)} d`;
  }

  async function copyText(str) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(str); } catch {}
  }

  function showToast(text, type = 'ok') {
    const el = $('toast');
    el.textContent = text;
    el.className = `toast ${type} show`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3300);
  }

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  init();
})();