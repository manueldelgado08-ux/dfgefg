// auth.js - manejo básico de autenticación con Firebase + Google Sign-In
// Instrucciones: pega tu Firebase config en `firebaseConfig` más abajo.

// NOTE: No incluyo aquí tu configuración real por seguridad. Sigue el README para obtenerla.

let firebaseApp = null;
let auth = null;
let db = null;
// Leaderboard mode: 'firestore' or 'local'
window.LEADERBOARD_MODE = 'unknown';

// Llama a initAuth() una vez que Firebase SDK esté cargado
function initAuth() {
  if (!window.firebase || !window.firebase.initializeApp) {
    console.warn('Firebase SDK no cargado. Asegúrate de incluir los scripts de Firebase en index.html');
    return;
  }

  // Pega aquí tu configuración de Firebase (objeto obtenido en la consola de Firebase)
 
  const firebaseConfig = {

  apiKey: "AIzaSyDjBjEwbE-7uU955EQuVxfc89vE4m51cZk",

  authDomain: "snake-game-99f02.firebaseapp.com",

  projectId: "snake-game-99f02",

  // storageBucket should normally end with .appspot.com
  storageBucket: "snake-game-99f02.appspot.com",

  messagingSenderId: "381760396091",

  appId: "1:381760396091:web:1b61b8274a9533948f751e",

  measurementId: "G-L2NKW18388"

};

  // Inicializar app (si no está inicializada)
  try {
    if (!firebase.apps || !firebase.apps.length) {
      firebaseApp = firebase.initializeApp(firebaseConfig);
    } else {
      firebaseApp = firebase.app();
    }
    auth = firebase.auth();
    // Inicializar Firestore
    try { db = firebase.firestore(); } catch (e) { console.warn('Firestore no inicializado', e); }
  } catch (e) {
    console.error('Error inicializando Firebase:', e);
    // Mostrar error visible en la UI
    const userLabel = document.getElementById && document.getElementById('user-label');
    if (userLabel) userLabel.textContent = 'Error iniciando Firebase (ver consola)';
    return;
  }

  // Wiring: botones y estado
  const signInBtn = document.getElementById('sign-in-btn');
  const signOutBtn = document.getElementById('sign-out-btn');
  const userLabel = document.getElementById('user-label');

  if (signInBtn) signInBtn.addEventListener('click', googleSignIn);
  if (signOutBtn) signOutBtn.addEventListener('click', signOut);

  // Observador de estado
  auth.onAuthStateChanged(user => {
    if (user) {
      console.log('Usuario autenticado:', user.displayName, user.email);
      if (userLabel) userLabel.textContent = `Hola, ${user.displayName}`;
      if (signInBtn) signInBtn.style.display = 'none';
      if (signOutBtn) signOutBtn.style.display = 'inline-block';
    } else {
      if (userLabel) userLabel.textContent = 'No autenticado';
      if (signInBtn) signInBtn.style.display = 'inline-block';
      if (signOutBtn) signOutBtn.style.display = 'none';
    }
  });

  // Leaderboard refresh wiring
  const refreshBtn = document.getElementById('refresh-leaderboard');
  if (refreshBtn) refreshBtn.addEventListener('click', async () => {
    try {
      const list = document.getElementById('leaderboard-list');
      if (list) {
        list.innerHTML = '<li>Cargando...</li>';
        const top = await getTopScores(10);
        list.innerHTML = '';
        if (top.length === 0) list.innerHTML = '<li>Sin puntuaciones</li>';
        top.forEach(r => {
          const li = document.createElement('li');
          li.textContent = `${r.name || 'Anónimo'} — ${r.score}`;
          list.appendChild(li);
        });
      }
    } catch (e) { console.error('Error refrescando leaderboard', e); }
  });
}

function googleSignIn() {
  if (!auth) { console.warn('Auth no inicializado'); return; }
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider)
    .then(result => {
      console.log('Inicio de sesión correcto', result.user);
      try {
        const userLabel = document.getElementById('user-label');
        if (userLabel && result.user) userLabel.textContent = `Hola, ${result.user.displayName}`;
      } catch (e) {}
    })
    .catch(err => {
      console.error('Error en signInWithPopup:', err);
      alert('Error iniciando sesión: ' + (err && err.message ? err.message : err));
    });
}

// Guarda una puntuación en Firestore (si db está disponible)
async function saveScore(user, score) {
  const payload = {
    uid: user && user.uid ? user.uid : null,
    name: user && user.displayName ? user.displayName : null,
    score: score,
    // for firestore we use serverTimestamp, but for local include numeric ts
    ts: Date.now()
  };
  if (!db) {
    // fallback local
    saveLocalScore(payload);
    try { window.LEADERBOARD_MODE = 'local'; } catch(e){}
    return;
  }
  try {
    // Use firestore serverTimestamp when available
    const fsPayload = Object.assign({}, payload);
    fsPayload.ts = firebase.firestore.FieldValue.serverTimestamp();
    await db.collection('scores').add(fsPayload);
    console.log('Puntuación guardada (firestore)', payload);
    try { window.LEADERBOARD_MODE = 'firestore'; } catch(e){}
  } catch (e) {
    console.error('Error guardando puntuación en Firestore, guardando localmente', e);
    saveLocalScore(payload);
    try { window.LEADERBOARD_MODE = 'local'; } catch(e){}
  }
}

// Obtiene top scores ordenadas desc
async function getTopScores(limit = 10) {
  // If Firestore available, try to read; otherwise fallback to localStorage
  if (db) {
    try {
      const snap = await db.collection('scores').orderBy('score', 'desc').limit(limit).get();
      const out = [];
      snap.forEach(d => { out.push(Object.assign({ id: d.id }, d.data())); });
      try { window.LEADERBOARD_MODE = 'firestore'; } catch(e){}
      return out;
    } catch (e) {
      console.error('Error obteniendo top scores (firestore):', e);
      // If permission error or other, fall back to local
      try { window.LEADERBOARD_MODE = 'local'; } catch(e){}
      return getLocalScores(limit);
    }
  }
  // No db configured: use local scores
  try { window.LEADERBOARD_MODE = 'local'; } catch(e){}
  return getLocalScores(limit);
}

// LocalStorage helpers (simple fallback)
function saveLocalScore(payload) {
  try {
    const key = 'local_scores_v1';
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    // add timestamp if not present
    if (!payload.ts) payload.ts = Date.now();
    arr.push(payload);
    // keep only last 200
    while (arr.length > 200) arr.shift();
    localStorage.setItem(key, JSON.stringify(arr));
    console.log('Score saved locally', payload);
  } catch (e) { console.warn('No se pudo guardar localmente', e); }
}

function getLocalScores(limit = 10) {
  try {
    const key = 'local_scores_v1';
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    // sort desc by score
    arr.sort((a,b) => (b.score||0) - (a.score||0));
    return arr.slice(0, limit).map((r, idx) => ({ id: 'local-'+idx, uid: r.uid||null, name: r.name||'Anónimo', score: r.score||0, ts: r.ts || Date.now() }));
  } catch (e) { console.warn('No se pudo leer scores locales', e); return []; }
}

function signOut() {
  if (!auth) return;
  auth.signOut().then(() => {
    console.log('Usuario desconectado');
  });
}