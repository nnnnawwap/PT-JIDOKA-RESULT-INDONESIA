/**
 * SupplierTrack - Authentication, Registration Security, OTP, Multi-Session, Role Guard & Realtime Firebase Sync
 * Client: PT Jidoka Result Indonesia
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define(['./data'], factory);
  } else if (typeof module === 'object' && module.exports) {
    const db = require('./data');
    module.exports = factory(db);
  } else {
    root.SupplierAuth = factory(root.SupplierDB);
  }
})(typeof self !== 'undefined' ? self : this, function (dbModule) {
  'use strict';

  const SESSION_KEY = 'suppliertrack_current_user';
  const ACTIVE_SESSIONS_KEY = 'suppliertrack_active_sessions';
  const LOCKOUT_KEY = 'suppliertrack_login_guard';
  const OTP_STORE_KEY = 'suppliertrack_otp_store';
  const COMPANY_INVITE_CODE = 'JIDOKA-2026';

  // Konfigurasi Firebase Proyek pt-jidoka-web
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyD6_gMcU-CmmhGrVYXiebfFiKdcoFQJOYo",
    authDomain: "pt-jidoka-web.firebaseapp.com",
    projectId: "pt-jidoka-web",
    storageBucket: "pt-jidoka-web.firebasestorage.app",
    messagingSenderId: "86146140142",
    appId: "1:86146140142:web:121bc1065d4c921243b0ff",
    measurementId: "G-9ELW6QKH3M"
  };

  const ROLE_MENUS = {
    'Admin Sistem': [
      { id: 'dashboard', title: 'Dashboard', icon: 'bi-grid-1x2', href: 'dashboard.html' },
      { id: 'kelola-akun', title: 'Kelola Akun', icon: 'bi-people', href: 'kelola-akun.html' }
    ],
    'Staf Purchasing': [
      { id: 'dashboard', title: 'Dashboard', icon: 'bi-grid-1x2', href: 'dashboard.html' },
      { id: 'pemasok', title: 'Data Pemasok', icon: 'bi-truck', href: 'pemasok.html' },
      { id: 'purchase-order', title: 'Purchase Order', icon: 'bi-file-earmark-text', href: 'purchase-order.html' },
      { id: 'laporan', title: 'Riwayat & Laporan', icon: 'bi-graph-up-arrow', href: 'laporan.html' }
    ],
    'Staf Gudang': [
      { id: 'dashboard', title: 'Dashboard', icon: 'bi-grid-1x2', href: 'dashboard.html' },
      { id: 'purchase-order', title: 'Purchase Order', icon: 'bi-file-earmark-text', href: 'purchase-order.html' },
      { id: 'penerimaan', title: 'Penerimaan Barang', icon: 'bi-box-seam', href: 'penerimaan.html' }
    ],
    'Manajer Pengadaan': [
      { id: 'dashboard', title: 'Dashboard', icon: 'bi-grid-1x2', href: 'dashboard.html' },
      { id: 'pemasok', title: 'Data Pemasok', icon: 'bi-truck', href: 'pemasok.html' },
      { id: 'purchase-order', title: 'Purchase Order', icon: 'bi-file-earmark-text', href: 'purchase-order.html' },
      { id: 'laporan', title: 'Riwayat & Laporan', icon: 'bi-graph-up-arrow', href: 'laporan.html' }
    ]
  };

  const ROLE_DESCRIPTIONS = {
    'Admin Sistem': 'Akses penuh manajemen akun pengguna, data pemasok, PO, penerimaan, dan laporan.',
    'Staf Purchasing': 'Mengelola data pemasok, menerbitkan Purchase Order baru, dan memantau laporan.',
    'Staf Gudang': 'Mencatat penerimaan barang fisik (Surat Jalan/DO) & melakukan evaluasi kuantitas dan harga.',
    'Manajer Pengadaan': 'Memantau ringkasan dashboard, daftar PO, data pemasok (view-only), dan laporan eksekutif.'
  };

  const memoryFallback = {};
  let firestoreDb = null;
  let firebaseConnected = false;
  let isApplyingRemoteSync = false;
  let dbHooked = false;

  function getDB() {
    return dbModule || (typeof window !== 'undefined' ? window.SupplierDB : null);
  }

  function getStorage() {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  }

  function readJson(key, defaultVal) {
    const s = getStorage();
    const raw = s ? s.getItem(key) : memoryFallback[key];
    if (!raw) return defaultVal;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return defaultVal;
    }
  }

  function writeJson(key, val) {
    const s = getStorage();
    const str = JSON.stringify(val);
    if (s) s.setItem(key, str);
    else memoryFallback[key] = str;
  }

  // =========================================================================
  // REALTIME FIREBASE CLOUD FIRESTORE SYNC ENGINE
  // =========================================================================

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (typeof document === 'undefined') return reject(new Error('No DOM'));
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === 'true') return resolve();
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', (e) => reject(e));
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = (e) => reject(e);
      document.head.appendChild(script);
    });
  }

  function pushUserToFirestore(userObj) {
    if (!firestoreDb || !userObj || !userObj.username) return;
    const docId = String(userObj.username).trim().toLowerCase();
    const cleanPayload = {
      user_id: Number(userObj.user_id) || Date.now(),
      role_id: Number(userObj.role_id) || 2,
      nama_lengkap: String(userObj.nama_lengkap || ''),
      username: docId,
      email: String(userObj.email || '').trim().toLowerCase(),
      no_hp: String(userObj.no_hp || '').trim(),
      password: String(userObj.password || ''),
      security_question: String(userObj.security_question || ''),
      security_answer: String(userObj.security_answer || ''),
      status_aktif: userObj.status_aktif !== false,
      is_demo: Boolean(userObj.is_demo),
      updated_at: new Date().toISOString()
    };

    firestoreDb
      .collection('users')
      .doc(docId)
      .set(cleanPayload, { merge: true })
      .catch((err) => console.warn('[SupplierAuth] Gagal mengirim data akun ke Firestore:', err));
  }

  function deleteUserFromFirestore(username) {
    if (!firestoreDb || !username) return;
    const docId = String(username).trim().toLowerCase();
    firestoreDb
      .collection('users')
      .doc(docId)
      .delete()
      .catch((err) => console.warn('[SupplierAuth] Gagal menghapus akun di Firestore:', err));
  }

  function hookSupplierDBMutations() {
    const db = getDB();
    if (!db || dbHooked) return;
    dbHooked = true;

    if (typeof db.insert === 'function') {
      const origInsert = db.insert.bind(db);
      db.insert = function (table, record) {
        const result = origInsert(table, record);
        if (table === 'users' && !isApplyingRemoteSync && result) {
          pushUserToFirestore(result);
        }
        return result;
      };
    }

    if (typeof db.update === 'function') {
      const origUpdate = db.update.bind(db);
      db.update = function (table, id, updates) {
        const result = origUpdate(table, id, updates);
        if (table === 'users' && !isApplyingRemoteSync && result) {
          pushUserToFirestore(result);
        }
        return result;
      };
    }

    const removeMethodName = typeof db.remove === 'function' ? 'remove' : (typeof db.delete === 'function' ? 'delete' : null);
    if (removeMethodName) {
      const origRemove = db[removeMethodName].bind(db);
      db[removeMethodName] = function (table, id) {
        let targetUser = null;
        if (table === 'users' && !isApplyingRemoteSync) {
          targetUser = db.getAll('users').find((u) => String(u.user_id) === String(id));
        }
        const result = origRemove(table, id);
        if (table === 'users' && !isApplyingRemoteSync && targetUser) {
          deleteUserFromFirestore(targetUser.username);
        }
        return result;
      };
    }
  }

  function syncActiveSessionWithLatestUsers(latestUsers) {
    const current = getCurrentUser();
    if (!current || !Array.isArray(latestUsers)) return;

    const matched = latestUsers.find(
      (u) => String(u.username).toLowerCase() === String(current.username).toLowerCase()
    );
    if (!matched) return;

    if (matched.status_aktif === false) {
      logout(true);
      return;
    }

    const db = getDB();
    const roles = db ? db.getAll('role') : [];
    const role = roles.find((r) => Number(r.role_id) === Number(matched.role_id));
    const roleName = role ? role.nama_role : current.nama_role;

    if (matched.nama_lengkap !== current.nama_lengkap || roleName !== current.nama_role) {
      setCurrentUser({
        ...current,
        user_id: matched.user_id,
        role_id: matched.role_id,
        nama_role: roleName,
        nama_lengkap: matched.nama_lengkap,
        email: matched.email || current.email
      });
    }
  }

  function startRealtimeUsersListener() {
    const db = getDB();
    if (!firestoreDb || !db) return;

    hookSupplierDBMutations();

    firestoreDb.collection('users').onSnapshot(
      (snapshot) => {
        firebaseConnected = true;
        isApplyingRemoteSync = true;

        try {
          const localUsers = db.getAll('users') || [];

          // Jika koleksi users di Firestore masih kosong, unggah data awal lokal ke Firestore
          if (snapshot.empty) {
            localUsers.forEach((u) => pushUserToFirestore(u));
            return;
          }

          const remoteMap = new Map();
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data && data.username) {
              remoteMap.set(String(data.username).toLowerCase(), data);
            }
          });

          // Sinkronkan setiap akun dari Firestore ke penyimpanan lokal browser
          remoteMap.forEach((remoteUser, uname) => {
            const existingLocal = localUsers.find(
              (u) => String(u.username).toLowerCase() === uname
            );
            if (existingLocal) {
              db.update('users', existingLocal.user_id, {
                role_id: remoteUser.role_id,
                nama_lengkap: remoteUser.nama_lengkap,
                email: remoteUser.email,
                no_hp: remoteUser.no_hp,
                password: remoteUser.password,
                security_question: remoteUser.security_question,
                security_answer: remoteUser.security_answer,
                status_aktif: remoteUser.status_aktif,
                is_demo: Boolean(remoteUser.is_demo)
              });
            } else {
              db.insert('users', {
                role_id: remoteUser.role_id,
                nama_lengkap: remoteUser.nama_lengkap,
                username: uname,
                email: remoteUser.email,
                no_hp: remoteUser.no_hp,
                password: remoteUser.password,
                security_question: remoteUser.security_question,
                security_answer: remoteUser.security_answer,
                status_aktif: remoteUser.status_aktif !== false,
                is_demo: Boolean(remoteUser.is_demo)
              });
            }
          });

          // Unggah akun lokal baru yang belum ada di Firestore (misalnya dibuat saat offline)
          localUsers.forEach((localU) => {
            const uname = String(localU.username).toLowerCase();
            if (!remoteMap.has(uname)) {
              pushUserToFirestore(localU);
            }
          });

          const updatedUsers = db.getAll('users') || [];
          syncActiveSessionWithLatestUsers(updatedUsers);

          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('suppliertrack:users-synced', { detail: updatedUsers })
            );
          }
        } finally {
          isApplyingRemoteSync = false;
        }
      },
      (error) => {
        firebaseConnected = false;
        console.warn('[SupplierAuth] Koneksi realtime Firestore terganggu, memakai mode lokal:', error);
      }
    );
  }

  function initFirebaseRealtime() {
    if (typeof window === 'undefined') return;
    hookSupplierDBMutations();

    Promise.resolve()
      .then(() => {
        if (window.firebase && window.firebase.firestore) return;
        return loadScriptOnce('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
          .then(() => loadScriptOnce('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'));
      })
      .then(() => {
        if (!window.firebase) return;
        if (!window.firebase.apps.length) {
          window.firebase.initializeApp(FIREBASE_CONFIG);
        }
        firestoreDb = window.firebase.firestore();
        startRealtimeUsersListener();
      })
      .catch((err) => {
        console.warn('[SupplierAuth] Firebase SDK belum termuat, berjalan dengan penyimpanan lokal:', err);
      });
  }

  // =========================================================================
  // SESSION, LOCKOUT, LOGIN, REGISTER & ROLE GUARD
  // =========================================================================

  function getCurrentUser() {
    return readJson(SESSION_KEY, null);
  }

  function setCurrentUser(user) {
    writeJson(SESSION_KEY, user);
    if (user && user.user_id) {
      upsertActiveSession(user);
    }
  }

  function getLoggedInSessions() {
    const list = readJson(ACTIVE_SESSIONS_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function upsertActiveSession(sessionData) {
    const sessions = getLoggedInSessions().filter(s => String(s.user_id) !== String(sessionData.user_id));
    sessions.push({ ...sessionData, last_active_at: Date.now() });
    writeJson(ACTIVE_SESSIONS_KEY, sessions);
  }

  function getSameRoleSwitchableSessions() {
    const current = getCurrentUser();
    if (!current) return [];
    const sessions = getLoggedInSessions();
    const hasCurrent = sessions.some(s => String(s.user_id) === String(current.user_id));
    const pool = hasCurrent ? sessions : [...sessions, current];
    return pool.filter(s => s.nama_role === current.nama_role);
  }

  function switchActiveSession(targetUserId) {
    const current = getCurrentUser();
    if (!current) return { success: false, message: 'Tidak ada sesi aktif.' };

    const pool = getLoggedInSessions();
    const target = pool.find(s => String(s.user_id) === String(targetUserId));
    if (!target) {
      return { success: false, message: 'Akun tersebut belum masuk atau sudah logout.' };
    }
    if (target.nama_role !== current.nama_role) {
      return { success: false, message: 'Hanya dapat beralih cepat antar akun pada peran/staf yang sama.' };
    }

    setCurrentUser(target);
    return { success: true, user: target };
  }

  function getLoginLockState() {
    const state = readJson(LOCKOUT_KEY, { attempts: 0, lockedUntil: 0 });
    const now = Date.now();
    if (state.lockedUntil && state.lockedUntil > now) {
      return {
        isLocked: true,
        remainingSeconds: Math.ceil((state.lockedUntil - now) / 1000),
        attempts: state.attempts
      };
    }
    if (state.lockedUntil && state.lockedUntil <= now) {
      const reset = { attempts: 0, lockedUntil: 0 };
      writeJson(LOCKOUT_KEY, reset);
      return { isLocked: false, remainingSeconds: 0, attempts: 0 };
    }
    return { isLocked: false, remainingSeconds: 0, attempts: state.attempts || 0 };
  }

  function recordFailedAttempt() {
    const state = getLoginLockState();
    const nextAttempts = (state.attempts || 0) + 1;
    let lockedUntil = 0;
    if (nextAttempts >= 5) {
      lockedUntil = Date.now() + 30000;
    }
    writeJson(LOCKOUT_KEY, { attempts: nextAttempts, lockedUntil });
    return { attempts: nextAttempts, isLocked: lockedUntil > 0, remainingSeconds: lockedUntil > 0 ? 30 : 0 };
  }

  function clearFailedAttempts() {
    writeJson(LOCKOUT_KEY, { attempts: 0, lockedUntil: 0 });
  }

  function login(username, password, selectedRole, options = {}) {
    const lock = getLoginLockState();
    if (lock.isLocked) {
      return {
        success: false,
        locked: true,
        remainingSeconds: lock.remainingSeconds,
        message: `Terlalu banyak percobaan gagal. Silakan tunggu ${lock.remainingSeconds} detik sebelum mencoba lagi.`
      };
    }

    if (!username || !password) {
      return { success: false, message: 'Role, username, dan password wajib diisi.' };
    }

    const cleanUsername = String(username).trim().toLowerCase();
    const cleanPassword = String(password).trim();

    const db = getDB();
    const users = db.getAll('users');
    const roles = db.getAll('role');

    const matchedUser = users.find(
      (u) => String(u.username).toLowerCase() === cleanUsername && u.password === cleanPassword
    );

    if (!matchedUser) {
      const failInfo = recordFailedAttempt();
      const left = Math.max(0, 5 - failInfo.attempts);
      const extra = failInfo.isLocked
        ? ' Akun dikunci sementara 30 detik.'
        : (left <= 2 ? ` (${left} percobaan tersisa)` : '');
      return {
        success: false,
        locked: failInfo.isLocked,
        remainingSeconds: failInfo.remainingSeconds,
        message: 'Username atau password tidak sesuai.' + extra
      };
    }

    if (!matchedUser.status_aktif) {
      return { success: false, message: 'Akun Anda sedang dinonaktifkan. Hubungi Administrator.' };
    }

    const isDemoAccount = Boolean(matchedUser.is_demo);
    if (options.mode === 'real' && isDemoAccount) {
      return {
        success: false,
        isDemoMismatch: true,
        message: `Akun "${matchedUser.username}" adalah Akun Demo. Silakan pilih mode "Akun Demo" untuk menggunakannya, atau masuk dengan akun karyawan terdaftar.`
      };
    }
    if (options.mode === 'demo' && !isDemoAccount) {
      return {
        success: false,
        message: `Akun "${matchedUser.username}" adalah Akun Asli. Silakan gunakan tab "Akun Asli" untuk masuk.`
      };
    }

    const role = roles.find((r) => r.role_id === matchedUser.role_id);
    const roleName = role ? role.nama_role : 'Pengguna';

    if (selectedRole !== undefined && selectedRole !== null && String(selectedRole).trim() !== '') {
      const selStr = String(selectedRole).trim();
      const matchesById = String(matchedUser.role_id) === selStr;
      const matchesByName = roleName.toLowerCase() === selStr.toLowerCase();
      if (!matchesById && !matchesByName) {
        const failInfo = recordFailedAttempt();
        return {
          success: false,
          locked: failInfo.isLocked,
          remainingSeconds: failInfo.remainingSeconds,
          message: `Peran yang dipilih tidak sesuai dengan hak akses akun "${matchedUser.username}".`
        };
      }
    }

    clearFailedAttempts();

    const sessionData = {
      user_id: matchedUser.user_id,
      role_id: matchedUser.role_id,
      nama_role: roleName,
      nama_lengkap: matchedUser.nama_lengkap,
      username: matchedUser.username,
      email: matchedUser.email || '',
      is_demo: isDemoAccount,
      auth_type: isDemoAccount ? 'demo' : 'real'
    };

    setCurrentUser(sessionData);
    return { success: true, user: sessionData };
  }

  function quickLogin(username) {
    clearFailedAttempts();
    return login(username, 'demo123', undefined, { mode: 'demo' });
  }

  function logout(redirect = true) {
    const current = getCurrentUser();
    const storage = getStorage();
    if (current) {
      const remaining = getLoggedInSessions().filter(s => String(s.user_id) !== String(current.user_id));
      writeJson(ACTIVE_SESSIONS_KEY, remaining);
    }
    if (storage) {
      storage.removeItem(SESSION_KEY);
    } else {
      delete memoryFallback[SESSION_KEY];
    }
    if (redirect && typeof window !== 'undefined') {
      window.location.href = 'index.html';
    }
  }

  function logoutAll(redirect = true) {
    const storage = getStorage();
    if (storage) {
      storage.removeItem(SESSION_KEY);
      storage.removeItem(ACTIVE_SESSIONS_KEY);
    } else {
      delete memoryFallback[SESSION_KEY];
      delete memoryFallback[ACTIVE_SESSIONS_KEY];
    }
    if (redirect && typeof window !== 'undefined') {
      window.location.href = 'index.html';
    }
  }

  function validatePasswordStrength(pwd) {
    const val = String(pwd || '');
    const checks = {
      length: val.length >= 8,
      upper: /[A-Z]/.test(val),
      lower: /[a-z]/.test(val),
      numberOrSymbol: /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(val)
    };
    const score = Object.values(checks).filter(Boolean).length;
    let label = 'Sangat Lemah';
    let color = '#E5484D';
    if (score === 2) { label = 'Lemah'; color = '#EE9B27'; }
    else if (score === 3) { label = 'Cukup Kuat'; color = '#00AEEB'; }
    else if (score === 4) { label = 'Sangat Kuat'; color = '#1FA971'; }

    return {
      score,
      percent: score * 25,
      label,
      color,
      checks,
      isValid: checks.length && checks.upper && checks.lower && checks.numberOrSymbol
    };
  }

  function generateOTP(purpose, targetKey) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const store = readJson(OTP_STORE_KEY, {});
    store[`${purpose}:${String(targetKey).toLowerCase()}`] = {
      code,
      expiresAt: Date.now() + 120000,
      attempts: 0
    };
    writeJson(OTP_STORE_KEY, store);
    return { code, expiresInSeconds: 120 };
  }

  function verifyOTP(purpose, targetKey, inputCode) {
    const store = readJson(OTP_STORE_KEY, {});
    const k = `${purpose}:${String(targetKey).toLowerCase()}`;
    const entry = store[k];
    if (!entry) {
      return { success: false, message: 'Kode OTP belum dibuat atau sudah kedaluwarsa. Kirim ulang OTP.' };
    }
    if (Date.now() > entry.expiresAt) {
      delete store[k];
      writeJson(OTP_STORE_KEY, store);
      return { success: false, expired: true, message: 'Kode OTP telah kedaluwarsa (melebihi 2 menit). Silakan kirim ulang kode baru.' };
    }
    if (entry.attempts >= 3) {
      return { success: false, locked: true, message: 'Batas percobaan OTP (3x) terlampaui. Silakan minta kode OTP baru.' };
    }

    const cleanInput = String(inputCode || '').trim();
    if (cleanInput !== entry.code) {
      entry.attempts += 1;
      store[k] = entry;
      writeJson(OTP_STORE_KEY, store);
      const rem = Math.max(0, 3 - entry.attempts);
      return {
        success: false,
        message: rem > 0 ? `Kode OTP tidak sesuai. Sisa percobaan: ${rem}x.` : 'Kode OTP salah 3x. Silakan kirim ulang kode baru.'
      };
    }

    delete store[k];
    writeJson(OTP_STORE_KEY, store);
    return { success: true };
  }

  function registerAccount(payload) {
    const nama = String(payload.nama_lengkap || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    const noHp = String(payload.no_hp || '').trim();
    const username = String(payload.username || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const roleId = Number(payload.role_id);
    const securityQuestion = String(payload.security_question || '').trim();
    const securityAnswer = String(payload.security_answer || '').trim().toLowerCase();
    const inviteCode = String(payload.invite_code || '').trim().toUpperCase();

    if (!nama || !email || !username || !password || !roleId) {
      return { success: false, message: 'Semua data wajib belum dilengkapi.' };
    }
    if (!/^[a-z0-9._-]{4,24}$/.test(username)) {
      return { success: false, message: 'Username harus 4–24 karakter (huruf kecil, angka, titik, atau underscore).' };
    }
    if (inviteCode !== COMPANY_INVITE_CODE) {
      return { success: false, message: `Kode otorisasi perusahaan tidak valid (gunakan kode resmi: ${COMPANY_INVITE_CODE}).` };
    }
    const strength = validatePasswordStrength(password);
    if (!strength.isValid) {
      return { success: false, message: 'Kata sandi belum memenuhi seluruh kriteria keamanan.' };
    }

    const db = getDB();
    const users = db.getAll('users');
    if (users.some(u => String(u.username).toLowerCase() === username)) {
      return { success: false, message: 'Username sudah terdaftar. Gunakan username lain.' };
    }
    if (users.some(u => u.email && String(u.email).toLowerCase() === email)) {
      return { success: false, message: 'Email sudah digunakan oleh akun lain.' };
    }

    const created = db.insert('users', {
      role_id: roleId,
      nama_lengkap: nama,
      username,
      email,
      no_hp: noHp,
      password,
      security_question: securityQuestion,
      security_answer: securityAnswer,
      status_aktif: true,
      is_demo: false
    });

    // Pastikan data langsung terkirim ke Firebase Firestore secara realtime
    pushUserToFirestore(created);

    return { success: true, user: created };
  }

  function findAccountForRecovery(identifier, selectedRole) {
    const clean = String(identifier || '').trim().toLowerCase();
    if (!clean) return { success: false, message: 'Masukkan username atau email terdaftar.' };

    const db = getDB();
    const users = db.getAll('users');
    const roles = db.getAll('role');
    const user = users.find(
      u => String(u.username).toLowerCase() === clean || (u.email && String(u.email).toLowerCase() === clean)
    );

    if (!user) {
      return { success: false, message: 'Akun dengan username/email tersebut tidak ditemukan.' };
    }
    if (!user.status_aktif) {
      return { success: false, message: 'Akun sedang dinonaktifkan. Hubungi Administrator.' };
    }

    const role = roles.find(r => r.role_id === user.role_id);
    const roleName = role ? role.nama_role : 'Pengguna';

    if (selectedRole && String(user.role_id) !== String(selectedRole) && roleName.toLowerCase() !== String(selectedRole).toLowerCase()) {
      return { success: false, message: `Akun ditemukan, namun peran tidak sesuai dengan ${selectedRole}.` };
    }

    const rawEmail = user.email || `${user.username}@jidoka.co.id`;
    const [eUser, eDom] = rawEmail.split('@');
    const maskedEmail = `${eUser.slice(0, 2)}***@${eDom || 'jidoka.co.id'}`;

    return {
      success: true,
      account: {
        user_id: user.user_id,
        username: user.username,
        nama_lengkap: user.nama_lengkap,
        role_id: user.role_id,
        nama_role: roleName,
        masked_email: maskedEmail,
        security_question: user.security_question || ''
      }
    };
  }

  function resetPasswordWithOTP(userId, newPassword) {
    const strength = validatePasswordStrength(newPassword);
    if (!strength.isValid) {
      return { success: false, message: 'Kata sandi baru harus memenuhi syarat keamanan (min 8 karakter, huruf besar, kecil, angka/simbol).' };
    }
    const db = getDB();
    const updated = db.update('users', Number(userId), { password: String(newPassword) });
    if (!updated) {
      return { success: false, message: 'Gagal memperbarui kata sandi.' };
    }
    pushUserToFirestore(updated);
    clearFailedAttempts();
    return { success: true };
  }

  function requireAuth(allowedRoleNames) {
    if (typeof window === 'undefined') return true;

    const user = getCurrentUser();
    if (!user) {
      const currentPage = window.location.pathname.split('/').pop() || 'index.html';
      if (currentPage !== 'index.html') {
        window.location.href = 'index.html';
      }
      return false;
    }

    if (Array.isArray(allowedRoleNames) && allowedRoleNames.length > 0) {
      if (!allowedRoleNames.includes(user.nama_role)) {
        window.location.href = 'akses-ditolak.html';
        return false;
      }
    }
    return true;
  }

  function getMenuForRole(roleName) {
    return ROLE_MENUS[roleName] || ROLE_MENUS['Staf Purchasing'];
  }

  function updateCurrentProfile(updates) {
    const current = getCurrentUser();
    if (!current) return { success: false, message: 'Sesi tidak ditemukan.' };

    const cleanUpdates = {};
    if (updates.nama_lengkap && updates.nama_lengkap.trim()) {
      cleanUpdates.nama_lengkap = updates.nama_lengkap.trim();
    }
    if (updates.password && updates.password.trim()) {
      cleanUpdates.password = updates.password.trim();
    }

    const db = getDB();
    const updatedDbUser = db.update('users', current.user_id, cleanUpdates);
    if (!updatedDbUser) {
      return { success: false, message: 'Gagal memperbarui data pengguna.' };
    }

    pushUserToFirestore(updatedDbUser);

    const newSession = {
      ...current,
      nama_lengkap: updatedDbUser.nama_lengkap
    };
    setCurrentUser(newSession);
    return { success: true, user: newSession };
  }

  // Jalankan koneksi realtime Firestore otomatis saat halaman dimuat
  initFirebaseRealtime();

  return {
    SESSION_KEY,
    ACTIVE_SESSIONS_KEY,
    ROLE_MENUS,
    ROLE_DESCRIPTIONS,
    COMPANY_INVITE_CODE,
    getCurrentUser,
    setCurrentUser,
    getLoggedInSessions,
    getSameRoleSwitchableSessions,
    switchActiveSession,
    getLoginLockState,
    clearFailedAttempts,
    login,
    quickLogin,
    logout,
    logoutAll,
    validatePasswordStrength,
    generateOTP,
    verifyOTP,
    registerAccount,
    findAccountForRecovery,
    resetPasswordWithOTP,
    requireAuth,
    getMenuForRole,
    updateCurrentProfile,
    isFirebaseConnected: () => firebaseConnected
  };
});
