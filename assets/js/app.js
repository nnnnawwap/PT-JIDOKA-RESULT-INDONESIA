/**
 * SupplierTrack - Shared UI Application Controller
 * Client: PT Jidoka Result Indonesia
 * Handles dynamic sidebar/topbar injection, active menu states, live notification center,
 * global quick search (Ctrl+K), profile editor, toast notifications, confirmation modals,
 * and Indonesian date formatting.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define(['./auth', './data', './rules'], factory);
  } else if (typeof module === 'object' && module.exports) {
    const auth = require('./auth');
    const db = require('./data');
    const rules = require('./rules');
    module.exports = factory(auth, db, rules);
  } else {
    root.SupplierApp = factory(root.SupplierAuth, root.SupplierDB, root.SupplierRules);
  }
})(typeof self !== 'undefined' ? self : this, function (authModule, dbModule, rulesModule) {
  'use strict';

  /**
   * Escapes HTML special characters to prevent XSS / broken markup.
   * @param {any} str
   * @returns {string}
   */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Formats a Date object or ISO string into standard Indonesian formal date:
   * e.g., "Rabu, 11 November 2026"
   * @param {Date|string} dateInput 
   * @returns {string}
   */
  function formatIndonesianDate(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (isNaN(d.getTime())) return '-';

    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const dayName = days[d.getDay()];
    const dateNum = d.getDate();
    const monthName = months[d.getMonth()];
    const year = d.getFullYear();

    return `${dayName}, ${dateNum < 10 ? '0' + dateNum : dateNum} ${monthName} ${year}`;
  }

  /**
   * Formats ISO date string into compact Indonesian date: "11 Nov 2026"
   * @param {string|Date} dateInput
   * @returns {string}
   */
  function formatShortIndoDate(dateInput) {
    if (!dateInput) return '-';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const day = String(d.getDate()).padStart(2, '0');
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  /**
   * Formats user's initials (e.g., "Siti Rahmawati" -> "SR")
   * @param {string} fullName 
   * @returns {string}
   */
  function getUserInitials(fullName) {
    if (!fullName) return 'ST';
    const parts = fullName.trim().split(/\s+/).filter(p => !p.includes('.'));
    if (parts.length === 0) return 'ST';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  /**
   * Returns consistent conformity badge HTML for a status string.
   * @param {string} status
   * @param {string} [extraText]
   * @returns {string}
   */
  function getStatusBadgeHtml(status, extraText = '') {
    const suffix = extraText ? ` (${escapeHtml(extraText)})` : '';
    if (status === 'Sesuai') {
      return `<span class="badge-conformity badge-sesuai"><i class="bi bi-check-circle-fill"></i>Sesuai${suffix}</span>`;
    }
    if (status === 'Under-supply') {
      return `<span class="badge-conformity badge-under-supply"><i class="bi bi-arrow-down-circle-fill"></i>Under-supply${suffix}</span>`;
    }
    if (status === 'Over-supply') {
      return `<span class="badge-conformity badge-over-supply"><i class="bi bi-arrow-up-circle-fill"></i>Over-supply${suffix}</span>`;
    }
    return `<span class="badge-conformity" style="background:#F0FAFE; color:#007EB3; border:1px solid #B3E6FA;"><i class="bi bi-hourglass-split"></i>Menunggu${suffix}</span>`;
  }

  /**
   * Returns consistent badge HTML for Price Conformity status.
   * @param {string} statusHarga
   * @param {string} [extraText]
   * @returns {string}
   */
  function getPriceBadgeHtml(statusHarga, extraText = '') {
    const suffix = extraText ? ` (${escapeHtml(extraText)})` : '';
    if (statusHarga === 'Sesuai') {
      return `<span class="badge-conformity badge-sesuai"><i class="bi bi-tag-fill"></i>Harga Sesuai${suffix}</span>`;
    }
    if (statusHarga === 'Over-price') {
      return `<span class="badge-conformity badge-over-supply"><i class="bi bi-graph-up-arrow"></i>Over-price${suffix}</span>`;
    }
    if (statusHarga === 'Under-price') {
      return `<span class="badge-conformity" style="background: var(--info-bg); color: var(--primary-dark); border: 1px solid var(--lavender-border);"><i class="bi bi-graph-down-arrow"></i>Under-price${suffix}</span>`;
    }
    return `<span class="badge-conformity" style="background:#F0FAFE; color:#007EB3; border:1px solid #B3E6FA;"><i class="bi bi-hourglass-split"></i>Belum Dinilai</span>`;
  }

  /**
   * Renders a slim progress bar matching the conformity state.
   * @param {number} pct
   * @param {string} status
   * @returns {string}
   */
  function renderProgressBar(pct, status) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    let cls = 'waiting';
    if (status === 'Sesuai') cls = 'sesuai';
    else if (status === 'Under-supply') cls = 'under';
    else if (status === 'Over-supply') cls = 'over';
    return `
      <div class="progress-track" title="${pct}% terealisasi">
        <div class="progress-fill ${cls}" style="width: ${clamped}%;"></div>
      </div>
    `;
  }

  /**
   * Computes live actionable notifications from SupplierDB.
   * @param {Object} user
   * @returns {Array<Object>}
   */
  function buildLiveNotifications(user) {
    if (!dbModule) return [];
    const pos = dbModule.getAll('purchase_order') || [];
    const poDetails = dbModule.getAll('po_detail') || [];
    const receiptDetails = dbModule.getAll('receipt_detail') || [];
    const suppliers = dbModule.getAll('supplier') || [];
    const isGudang = user && user.nama_role === 'Staf Gudang';

    const alerts = [];

    pos.forEach((po) => {
      const lines = poDetails.filter(d => d.po_id === po.po_id);
      let ordered = 0;
      let received = 0;
      lines.forEach(l => {
        ordered += Number(l.qty_dipesan) || 0;
        received += rulesModule ? rulesModule.calculateCumulativeQty(l.po_detail_id, receiptDetails) : 0;
      });
      const sup = suppliers.find(s => s.supplier_id === po.supplier_id);
      const supName = sup ? sup.nama_supplier : 'Pemasok';
      const pct = ordered > 0 ? Math.round(((received / ordered) * 100) * 10) / 10 : 0;

      if (received === 0 && po.status_po === 'Open') {
        alerts.push({
          type: 'info',
          icon: 'bi-truck',
          bg: 'var(--lavender-subtle)',
          color: 'var(--primary)',
          title: `${po.no_po} Menunggu Kedatangan`,
          desc: `${supName} • Belum ada Surat Jalan diterima.`,
          href: isGudang ? `penerimaan.html?po_id=${po.po_id}` : `detail-evaluasi.html?po_id=${po.po_id}`
        });
      } else if (pct < 100 && po.status_po === 'Open') {
        alerts.push({
          type: 'warning',
          icon: 'bi-exclamation-triangle-fill',
          bg: 'var(--warning-bg)',
          color: 'var(--warning)',
          title: `Under-supply (${pct}%) • ${po.no_po}`,
          desc: `${supName} • Kurang ${(ordered - received).toLocaleString('id-ID')} unit (PO Open).`,
          href: isGudang ? `penerimaan.html?po_id=${po.po_id}` : `detail-evaluasi.html?po_id=${po.po_id}`
        });
      } else if (pct > 100) {
        alerts.push({
          type: 'danger',
          icon: 'bi-arrow-up-circle-fill',
          bg: 'var(--danger-bg)',
          color: 'var(--danger)',
          title: `Over-supply (${pct}%) • ${po.no_po}`,
          desc: `${supName} • Kelebihan +${(received - ordered).toLocaleString('id-ID')} unit.`,
          href: `detail-evaluasi.html?po_id=${po.po_id}`
        });
      }

      // Check Over-price alerts if any line has price variance > 0
      if (rulesModule && received > 0) {
        const hasOverPrice = lines.some(l => {
          const lineRec = rulesModule.calculateCumulativeQty(l.po_detail_id, receiptDetails);
          if (lineRec <= 0) return false;
          const pInfo = rulesModule.calculateWeightedAvgPrice(l.po_detail_id, receiptDetails, l.harga_satuan || 0);
          return rulesModule.determinePriceConformityStatus(pInfo.avgPrice, l.harga_satuan || 0) === 'Over-price';
        });
        if (hasOverPrice) {
          alerts.push({
            type: 'danger',
            icon: 'bi-cash-coin',
            bg: 'var(--danger-bg)',
            color: 'var(--danger)',
            title: `Over-price • ${po.no_po}`,
            desc: `${supName} • Harga faktur melebihi harga kontrak PO.`,
            href: `detail-evaluasi.html?po_id=${po.po_id}`
          });
        }
      }
    });

    return alerts;
  }

  /**
   * Renders the shared sidebar component dynamically based on current user's role.
   * @param {HTMLElement} sidebarEl 
   * @param {Object} user 
   * @param {string} activePageId 
   */
  function renderSidebar(sidebarEl, user, activePageId) {
    const roleName = user ? user.nama_role : 'Staf Purchasing';
    const menuItems = authModule.getMenuForRole(roleName);
    const currentPath = window.location.pathname.split('/').pop() || 'dashboard.html';

    // Quick action label tailored by role
    let quickSub = 'Pengadaan baru';
    let quickTitle = 'Aksi Cepat';
    let quickIcon = 'bi-plus';
    if (roleName === 'Staf Purchasing') {
      quickSub = 'Buat Purchase Order';
    } else if (roleName === 'Staf Gudang') {
      quickSub = 'Catat Penerimaan DO';
      quickIcon = 'bi-box-seam';
    } else if (roleName === 'Admin Sistem') {
      quickSub = 'Kelola Akun User';
      quickIcon = 'bi-person-plus';
    } else {
      quickSub = 'Buka Laporan Vendor';
      quickIcon = 'bi-graph-up-arrow';
    }

    const menuLinksHtml = menuItems.map((item) => {
      const isActive = (activePageId && item.id === activePageId) || currentPath === item.href;
      return `
        <a href="${item.href}" class="nav-item-link ${isActive ? 'active' : ''}" data-nav-id="${item.id}">
          <i class="bi ${item.icon}"></i>
          <span>${item.title}</span>
        </a>
      `;
    }).join('');

    sidebarEl.innerHTML = `
      <!-- Brand Section -->
      <a href="dashboard.html" class="brand-section">
        <div class="brand-logo-wrap">
          <img src="assets/img/logo-jidoka.png" alt="Logo PT Jidoka" class="brand-logo-img">
        </div>
        <div class="brand-info">
          <span class="brand-name" style="font-size: 1.02rem;">SupplierTrack</span>
          <span class="brand-sub" style="font-size: 0.62rem;">PT Jidoka Result Indonesia</span>
        </div>
      </a>

      <!-- Quick Action Box -->
      <div class="quick-action-box">
        <div class="quick-action-text">
          <span class="quick-action-title">${quickTitle}</span>
          <span class="quick-action-sub">${quickSub}</span>
        </div>
        <button type="button" class="quick-action-btn" id="btnQuickAction" title="${quickSub}">
          <i class="bi ${quickIcon}"></i>
        </button>
      </div>

      <!-- Navigation Links -->
      <nav class="sidebar-nav">
        <div class="sidebar-category-label">Menu Utama (${escapeHtml(roleName)})</div>
        ${menuLinksHtml}
      </nav>

      <!-- Bottom Help Card -->
      <div class="sidebar-help-card">
        <div class="help-illustration-wrapper mb-2">
          <svg width="68" height="48" viewBox="0 0 68 48" fill="none" xmlns="http://www.w3.org/2000/svg" class="mx-auto d-block">
            <rect x="8" y="4" width="52" height="32" rx="4" fill="#DCF4FD" stroke="#00AEEB" stroke-width="1.5"/>
            <line x1="14" y1="26" x2="26" y2="18" stroke="#00AEEB" stroke-width="2" stroke-linecap="round"/>
            <line x1="26" y1="18" x2="38" y2="24" stroke="#007EB3" stroke-width="2" stroke-linecap="round"/>
            <line x1="38" y1="24" x2="52" y2="12" stroke="#EE5D78" stroke-width="2" stroke-linecap="round"/>
            <circle cx="52" cy="12" r="2.5" fill="#EE5D78"/>
            <circle cx="26" cy="18" r="2" fill="#00AEEB"/>
            <path d="M30 36H38L40 42H28L30 36Z" fill="#8ADDF9"/>
            <rect x="22" y="42" width="24" height="2" rx="1" fill="#007EB3"/>
          </svg>
        </div>
        <div class="help-card-title">Panduan Evaluasi</div>
        <div class="help-card-desc">SOP kuantitas pengadaan &amp; performa vendor PT JRI.</div>
        <button type="button" class="help-btn" id="btnHelpModal">Buka Panduan</button>
      </div>
    `;

    // Bind Quick Action
    const quickBtn = sidebarEl.querySelector('#btnQuickAction');
    if (quickBtn) {
      quickBtn.addEventListener('click', () => {
        if (roleName === 'Staf Purchasing') {
          window.location.href = 'buat-po.html';
        } else if (roleName === 'Staf Gudang') {
          window.location.href = 'penerimaan.html';
        } else if (roleName === 'Admin Sistem') {
          window.location.href = 'kelola-akun.html';
        } else {
          window.location.href = 'laporan.html';
        }
      });
    }

    // Bind Help Guide
    const helpBtn = sidebarEl.querySelector('#btnHelpModal');
    if (helpBtn) {
      helpBtn.addEventListener('click', () => {
        showHelpModal();
      });
    }

    // Ensure mobile backdrop exists and closes drawer on nav click
    let backdrop = document.getElementById('sidebar-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'sidebar-backdrop';
      backdrop.className = 'sidebar-backdrop';
      document.body.appendChild(backdrop);
    }
    backdrop.addEventListener('click', () => {
      sidebarEl.classList.remove('mobile-open');
      backdrop.classList.remove('show');
    });
    sidebarEl.querySelectorAll('.nav-item-link').forEach(link => {
      link.addEventListener('click', () => {
        sidebarEl.classList.remove('mobile-open');
        backdrop.classList.remove('show');
      });
    });
  }

  /**
   * Renders the shared top bar component with live notifications, quick search (Ctrl+K),
   * editable profile, and demo role switcher.
   * @param {HTMLElement} topbarEl 
   * @param {Object} user 
   * @param {string} pageTitle 
   */
  function renderTopbar(topbarEl, user, pageTitle = 'Dashboard') {
    const todayIndo = formatIndonesianDate(new Date());
    const initials = user ? getUserInitials(user.nama_lengkap) : 'US';
    const userName = user ? user.nama_lengkap : 'Pengguna Demo';
    const userRole = user ? user.nama_role : 'Tamu';

    const alerts = buildLiveNotifications(user);
    const alertCount = alerts.length;

    const notifItemsHtml = alerts.length > 0
      ? alerts.slice(0, 8).map(a => `
        <a href="${a.href}" class="notif-item">
          <div class="notif-item-icon" style="background: ${a.bg}; color: ${a.color};">
            <i class="bi ${a.icon}"></i>
          </div>
          <div style="min-width: 0; flex: 1;">
            <div class="fw-bold" style="font-size: 0.78rem; color: var(--text);">${escapeHtml(a.title)}</div>
            <div class="text-muted" style="font-size: 0.72rem; line-height: 1.35;">${escapeHtml(a.desc)}</div>
          </div>
        </a>
      `).join('')
      : `
        <div class="p-4 text-center text-muted" style="font-size: 0.8rem;">
          <i class="bi bi-check-circle-fill text-success d-block mb-1" style="font-size: 1.4rem;"></i>
          Semua pengadaan berjalan normal &amp; sesuai!
        </div>
      `;

    const sameRoleSessions = authModule.getSameRoleSwitchableSessions ? authModule.getSameRoleSwitchableSessions() : [];
    const otherSameRoleSessions = sameRoleSessions.filter(s => user && String(s.user_id) !== String(user.user_id));

    const sameRoleSwitchHtml = otherSameRoleSessions.length > 0
      ? `
        <div class="dropdown-divider"></div>
        <div class="px-3 py-1 text-uppercase fw-bold text-muted" style="font-size: 0.64rem; letter-spacing: 0.6px;">
          Pindah Akun (${escapeHtml(userRole)})
        </div>
        ${otherSameRoleSessions.map(s => `
          <a href="#" class="dropdown-item-link switch-session-link" data-user-id="${s.user_id}" style="font-size: 0.78rem; padding: 7px 18px;">
            <span class="user-avatar-initials me-1" style="width: 22px; height: 22px; font-size: 0.62rem;">${escapeHtml(getUserInitials(s.nama_lengkap))}</span>
            <span class="flex-grow-1 text-truncate">${escapeHtml(s.nama_lengkap)}</span>
            <span class="badge bg-success-subtle text-success" style="font-size: 0.62rem;">Aktif</span>
          </a>
        `).join('')}
      `
      : '';

    const accountTypeBadge = user && user.is_demo
      ? `<span class="badge bg-warning-subtle text-dark border border-warning-subtle ms-1" style="font-size: 0.62rem;">DEMO</span>`
      : `<span class="badge bg-success-subtle text-success border border-success-subtle ms-1" style="font-size: 0.62rem;">RESMI</span>`;

    topbarEl.innerHTML = `
      <div class="d-flex align-items-center gap-3">
        <button type="button" class="mobile-menu-btn" id="btnMobileSidebarToggle" aria-label="Buka Menu">
          <i class="bi bi-list"></i>
        </button>
        <div class="topbar-page-header">
          <h1 class="topbar-page-title">${escapeHtml(pageTitle)}</h1>
          <span class="topbar-date"><i class="bi bi-calendar3 me-1"></i>${todayIndo}</span>
        </div>
      </div>

      <div class="topbar-actions">
        <!-- Quick Command Search Button -->
        <button type="button" class="topbar-search-btn" id="btnOpenCmdPalette" title="Pencarian Cepat (Ctrl+K)">
          <i class="bi bi-search"></i>
          <span class="topbar-search-label">Cari PO / Pemasok...</span>
          <span class="kbd-shortcut">Ctrl K</span>
        </button>

        <!-- Notification Bell & Popover -->
        <div class="notif-wrapper">
          <button type="button" class="topbar-icon-btn" id="topbarNotificationBtn" title="Pusat Notifikasi (${alertCount})">
            <i class="bi bi-bell"></i>
            ${alertCount > 0 ? `<span class="notif-badge-count">${alertCount > 9 ? '9+' : alertCount}</span>` : ''}
          </button>

          <div class="notif-popover" id="notifPopover">
            <div class="notif-header">
              <span class="fw-bold" style="font-size: 0.82rem;">Notifikasi Evaluasi</span>
              <span class="badge rounded-pill" style="background: var(--lavender); color: var(--primary-dark); font-size: 0.68rem;">${alertCount} Perlu Atensi</span>
            </div>
            <div class="notif-list">
              ${notifItemsHtml}
            </div>
          </div>
        </div>

        <!-- User Profile Dropdown -->
        <div class="user-chip-dropdown">
          <div class="user-chip" id="userChipBtn" role="button" tabindex="0">
            <div class="user-avatar-initials">${escapeHtml(initials)}</div>
            <div class="user-chip-details">
              <span class="user-chip-name">${escapeHtml(userName)}</span>
              <span class="user-chip-role">${escapeHtml(userRole)}</span>
            </div>
            <i class="bi bi-chevron-down user-chip-arrow"></i>
          </div>

          <div class="custom-dropdown-menu" id="userDropdownMenu" style="min-width: 245px;">
            <div class="px-3 py-2 border-bottom">
              <div class="d-flex align-items-center justify-content-between">
                <div class="fw-bold text-truncate" style="font-size: 0.8rem;">${escapeHtml(userName)}</div>
                ${accountTypeBadge}
              </div>
              <div class="text-muted" style="font-size: 0.72rem;">${escapeHtml(userRole)}</div>
            </div>
            <a href="#" class="dropdown-item-link" id="menuItemProfile">
              <i class="bi bi-person-gear me-2"></i> Profil &amp; Ubah Sandi
            </a>
            <a href="index.html?add_account=1" class="dropdown-item-link" id="menuItemAddAccount">
              <i class="bi bi-person-plus me-2"></i> Masuk Akun Lain
            </a>
            <a href="#" class="dropdown-item-link" id="menuItemResetSeed">
              <i class="bi bi-arrow-clockwise me-2"></i> Reset Data Demo
            </a>
            ${sameRoleSwitchHtml}
            <div class="dropdown-divider"></div>
            <a href="#" class="dropdown-item-link text-danger" id="menuItemLogout">
              <i class="bi bi-box-arrow-right me-2"></i> Keluar
            </a>
          </div>
        </div>
      </div>
    `;

    // Mobile Sidebar Toggle
    const mobileToggle = topbarEl.querySelector('#btnMobileSidebarToggle');
    if (mobileToggle) {
      mobileToggle.addEventListener('click', () => {
        const sidebarEl = document.getElementById('app-sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        if (sidebarEl) sidebarEl.classList.toggle('mobile-open');
        if (backdrop) backdrop.classList.toggle('show');
      });
    }

    // Command Palette Open
    const cmdBtn = topbarEl.querySelector('#btnOpenCmdPalette');
    if (cmdBtn) {
      cmdBtn.addEventListener('click', openCommandPalette);
    }

    // Dropdown & Popover Toggling
    const chipBtn = topbarEl.querySelector('#userChipBtn');
    const dropdownMenu = topbarEl.querySelector('#userDropdownMenu');
    const notifBtn = topbarEl.querySelector('#topbarNotificationBtn');
    const notifPopover = topbarEl.querySelector('#notifPopover');

    if (chipBtn && dropdownMenu) {
      chipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (notifPopover) notifPopover.classList.remove('show');
        dropdownMenu.classList.toggle('show');
      });
      chipBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          chipBtn.click();
        }
      });
    }

    if (notifBtn && notifPopover) {
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dropdownMenu) dropdownMenu.classList.remove('show');
        notifPopover.classList.toggle('show');
      });
    }

    document.addEventListener('click', (e) => {
      if (dropdownMenu && chipBtn && !chipBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
        dropdownMenu.classList.remove('show');
      }
      if (notifPopover && notifBtn && !notifBtn.contains(e.target) && !notifPopover.contains(e.target)) {
        notifPopover.classList.remove('show');
      }
    });

    // Same-role Logged-in Account Switcher
    topbarEl.querySelectorAll('.switch-session-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const uid = link.getAttribute('data-user-id');
        if (!uid || !authModule.switchActiveSession) return;
        const res = authModule.switchActiveSession(uid);
        if (res.success) {
          showToast(`Berpindah ke akun ${res.user.nama_lengkap} (${res.user.nama_role})`, 'success');
          setTimeout(() => {
            window.location.reload();
          }, 350);
        } else {
          showToast(res.message || 'Gagal berpindah akun.', 'danger');
        }
      });
    });

    // Profile click (Editable Profile Modal)
    const profileBtn = topbarEl.querySelector('#menuItemProfile');
    if (profileBtn) {
      profileBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (dropdownMenu) dropdownMenu.classList.remove('show');
        showProfileModal();
      });
    }

    // Reset Seed Data click
    const resetBtn = topbarEl.querySelector('#menuItemResetSeed');
    if (resetBtn) {
      resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (dropdownMenu) dropdownMenu.classList.remove('show');
        showConfirmModal({
          title: 'Reset ke Data Bawaan (Seed)?',
          message: 'Semua perubahan data lokal akan dikembalikan ke data awal prototype PT Jidoka Result Indonesia (12 PO, 6 Supplier, 12 Barang). Lanjutkan?',
          confirmText: 'Ya, Reset Data',
          cancelText: 'Batal',
          isDanger: true,
          onConfirm: () => {
            dbModule.resetSeed();
            showToast('Data berhasil di-reset ke kondisi awal!', 'success');
            setTimeout(() => {
              window.location.reload();
            }, 600);
          }
        });
      });
    }

    // Logout click
    const logoutBtn = topbarEl.querySelector('#menuItemLogout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (dropdownMenu) dropdownMenu.classList.remove('show');
        showConfirmModal({
          title: 'Konfirmasi Keluar',
          message: 'Apakah Anda yakin ingin keluar dari sistem SupplierTrack?',
          confirmText: 'Keluar',
          cancelText: 'Tetap di Sini',
          isDanger: true,
          onConfirm: () => {
            authModule.logout(true);
          }
        });
      });
    }
  }

  /**
   * Opens Global Command Palette modal (Ctrl+K) to quickly jump to POs, Suppliers, or Pages.
   */
  function openCommandPalette() {
    let cmdModalEl = document.getElementById('global-cmd-modal');
    if (!cmdModalEl) {
      cmdModalEl = document.createElement('div');
      cmdModalEl.id = 'global-cmd-modal';
      cmdModalEl.className = 'modal fade';
      cmdModalEl.tabIndex = -1;
      cmdModalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content cmd-modal-content">
            <div class="cmd-input-wrap">
              <i class="bi bi-search text-primary" style="font-size: 1.1rem;"></i>
              <input type="text" class="cmd-input" id="globalCmdInput" placeholder="Ketik No. PO, nama pemasok, nama barang, atau halaman..." autocomplete="off">
              <span class="kbd-shortcut">ESC</span>
            </div>
            <div class="cmd-results" id="globalCmdResults"></div>
          </div>
        </div>
      `;
      document.body.appendChild(cmdModalEl);
    }

    const inputEl = cmdModalEl.querySelector('#globalCmdInput');
    const resultsEl = cmdModalEl.querySelector('#globalCmdResults');
    const currentUser = authModule.getCurrentUser();
    const roleName = currentUser ? currentUser.nama_role : 'Staf Purchasing';
    const allowedPages = authModule.getMenuForRole(roleName);

    function renderResults(query) {
      const q = (query || '').trim().toLowerCase();
      const pos = dbModule.getAll('purchase_order') || [];
      const suppliers = dbModule.getAll('supplier') || [];
      const items = dbModule.getAll('item') || [];

      let html = '';

      // 1. Pages
      const matchedPages = allowedPages.filter(p => !q || p.title.toLowerCase().includes(q));
      if (matchedPages.length > 0) {
        html += `<div class="cmd-group-label">Halaman Navigasi</div>`;
        html += matchedPages.map(p => `
          <a href="${p.href}" class="cmd-result-item">
            <div class="d-flex align-items-center gap-2">
              <i class="bi ${p.icon} text-primary"></i>
              <span class="fw-semibold" style="font-size: 0.85rem;">${escapeHtml(p.title)}</span>
            </div>
            <span class="text-muted small">Buka halaman &rarr;</span>
          </a>
        `).join('');
      }

      // 2. Purchase Orders
      const matchedPOs = pos.filter(po => {
        const sup = suppliers.find(s => s.supplier_id === po.supplier_id);
        const supName = sup ? sup.nama_supplier : '';
        return !q || po.no_po.toLowerCase().includes(q) || supName.toLowerCase().includes(q) || (po.keterangan || '').toLowerCase().includes(q);
      }).slice(0, 6);

      if (matchedPOs.length > 0) {
        html += `<div class="cmd-group-label">Purchase Order</div>`;
        html += matchedPOs.map(po => {
          const sup = suppliers.find(s => s.supplier_id === po.supplier_id);
          return `
            <a href="detail-evaluasi.html?po_id=${po.po_id}" class="cmd-result-item">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-file-earmark-text text-primary"></i>
                <div>
                  <div class="fw-bold font-monospace" style="font-size: 0.84rem;">${escapeHtml(po.no_po)}</div>
                  <div class="text-muted" style="font-size: 0.72rem;">${escapeHtml(sup ? sup.nama_supplier : '-')} • ${escapeHtml(po.tanggal_po)}</div>
                </div>
              </div>
              <span class="${po.status_po === 'Open' ? 'badge-open' : 'badge-closed'}">${escapeHtml(po.status_po)}</span>
            </a>
          `;
        }).join('');
      }

      // 3. Suppliers (only if role has access to pemasok)
      if (roleName !== 'Staf Gudang') {
        const matchedSups = suppliers.filter(s =>
          !q || s.nama_supplier.toLowerCase().includes(q) || (s.nama_kontak || '').toLowerCase().includes(q)
        ).slice(0, 4);

        if (matchedSups.length > 0) {
          html += `<div class="cmd-group-label">Pemasok Terdaftar</div>`;
          html += matchedSups.map(s => `
            <a href="pemasok.html?search=${encodeURIComponent(s.nama_supplier)}" class="cmd-result-item">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-truck text-primary"></i>
                <div>
                  <div class="fw-semibold" style="font-size: 0.84rem;">${escapeHtml(s.nama_supplier)}</div>
                  <div class="text-muted" style="font-size: 0.72rem;">PIC: ${escapeHtml(s.nama_kontak || '-')}</div>
                </div>
              </div>
              <span class="${s.status === 'Aktif' ? 'badge-open' : 'badge-closed'}">${escapeHtml(s.status)}</span>
            </a>
          `).join('');
        }
      }

      // 4. Items Catalog
      if (q) {
        const matchedItems = items.filter(it =>
          it.nama_barang.toLowerCase().includes(q) || (it.kode_barang || '').toLowerCase().includes(q)
        ).slice(0, 4);

        if (matchedItems.length > 0) {
          html += `<div class="cmd-group-label">Katalog Material</div>`;
          html += matchedItems.map(it => `
            <a href="purchase-order.html?search=${encodeURIComponent(it.nama_barang)}" class="cmd-result-item">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-box text-primary"></i>
                <div>
                  <div class="fw-semibold" style="font-size: 0.84rem;">${escapeHtml(it.nama_barang)}</div>
                  <div class="text-muted" style="font-size: 0.72rem;">${escapeHtml(it.kode_barang || '-')} • Satuan: ${escapeHtml(it.satuan)}</div>
                </div>
              </div>
              <span class="text-muted small">Cari di PO &rarr;</span>
            </a>
          `).join('');
        }
      }

      if (!html) {
        html = `
          <div class="p-4 text-center text-muted" style="font-size: 0.84rem;">
            <i class="bi bi-search d-block mb-1" style="font-size: 1.5rem;"></i>
            Tidak ada hasil yang cocok untuk "<strong>${escapeHtml(query)}</strong>"
          </div>
        `;
      }

      resultsEl.innerHTML = html;
    }

    inputEl.value = '';
    renderResults('');
    inputEl.oninput = () => renderResults(inputEl.value);

    const bsModal = bootstrap.Modal.getOrCreateInstance(cmdModalEl);
    cmdModalEl.addEventListener('shown.bs.modal', () => {
      inputEl.focus();
    }, { once: true });
    bsModal.show();
  }

  /**
   * Opens editable Profile & Password modal for the active user.
   */
  function showProfileModal() {
    const user = authModule.getCurrentUser();
    if (!user) return;
    const roleDesc = (authModule.ROLE_DESCRIPTIONS && authModule.ROLE_DESCRIPTIONS[user.nama_role]) || '';

    let profileModalEl = document.getElementById('global-profile-modal');
    if (!profileModalEl) {
      profileModalEl = document.createElement('div');
      profileModalEl.id = 'global-profile-modal';
      profileModalEl.className = 'modal fade';
      profileModalEl.tabIndex = -1;
      profileModalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content modal-content-custom">
            <div class="modal-header-custom justify-content-between">
              <div class="d-flex align-items-center gap-2">
                <div class="modal-icon-badge"><i class="bi bi-person-badge"></i></div>
                <div>
                  <h5 class="modal-title-custom">Profil &amp; Pengaturan Akun</h5>
                  <div class="text-muted" style="font-size: 0.74rem;" id="profRoleLabel">-</div>
                </div>
              </div>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
            </div>
            <form id="globalProfileForm" novalidate>
              <div class="p-3 rounded-3 mb-3" style="background: var(--lavender-subtle); border: 1px solid var(--lavender-border); font-size: 0.76rem; color: var(--primary-dark);" id="profRoleDesc"></div>
              <div class="form-group mb-3">
                <label class="form-label" for="profUsername">Username</label>
                <input type="text" class="form-control-custom bg-light" id="profUsername" readonly>
              </div>
              <div class="form-group mb-3">
                <label class="form-label" for="profNamaLengkap">Nama Lengkap <span class="text-danger">*</span></label>
                <input type="text" class="form-control-custom" id="profNamaLengkap" required>
              </div>
              <div class="form-group mb-3">
                <label class="form-label" for="profNewPassword">Password Baru <span class="text-muted fw-normal">(Opsional, kosongkan jika tidak diubah)</span></label>
                <input type="password" class="form-control-custom" id="profNewPassword" placeholder="Minimal 4 karakter...">
              </div>
              <div class="modal-footer-custom">
                <button type="button" class="btn-secondary-custom" data-bs-dismiss="modal">Batal</button>
                <button type="submit" class="btn-primary-custom"><i class="bi bi-check2"></i> Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(profileModalEl);
    }

    profileModalEl.querySelector('#profRoleLabel').innerText = user.nama_role;
    profileModalEl.querySelector('#profRoleDesc').innerHTML = `<i class="bi bi-shield-check me-1"></i><strong>Wewenang:</strong> ${escapeHtml(roleDesc)}`;
    profileModalEl.querySelector('#profUsername').value = user.username;
    profileModalEl.querySelector('#profNamaLengkap').value = user.nama_lengkap;
    profileModalEl.querySelector('#profNewPassword').value = '';

    const form = profileModalEl.querySelector('#globalProfileForm');
    form.onsubmit = (e) => {
      e.preventDefault();
      const nama = profileModalEl.querySelector('#profNamaLengkap').value.trim();
      const pass = profileModalEl.querySelector('#profNewPassword').value.trim();
      if (!nama) {
        showToast('Nama lengkap tidak boleh kosong.', 'warning');
        return;
      }
      if (pass && pass.length < 4) {
        showToast('Password baru minimal 4 karakter.', 'warning');
        return;
      }
      const res = authModule.updateCurrentProfile({ nama_lengkap: nama, password: pass || undefined });
      if (res.success) {
        bootstrap.Modal.getInstance(profileModalEl).hide();
        showToast('Profil akun berhasil diperbarui!', 'success');
        setTimeout(() => window.location.reload(), 500);
      } else {
        showToast(res.message || 'Gagal memperbarui profil.', 'danger');
      }
    };

    bootstrap.Modal.getOrCreateInstance(profileModalEl).show();
  }

  /**
   * Displays an interactive Toast notification.
   * @param {string} message 
   * @param {'info'|'success'|'warning'|'danger'} type 
   * @param {number} duration 
   */
  function showToast(message, type = 'info', duration = 3500) {
    let container = document.getElementById('toast-container-custom');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container-custom';
      container.className = 'toast-container-custom';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast-custom toast-${type}`;

    let iconClass = 'bi-info-circle-fill';
    if (type === 'success') iconClass = 'bi-check-circle-fill';
    if (type === 'warning') iconClass = 'bi-exclamation-triangle-fill';
    if (type === 'danger') iconClass = 'bi-x-circle-fill';

    toast.innerHTML = `
      <i class="bi ${iconClass} toast-icon"></i>
      <div class="toast-message">${escapeHtml(message)}</div>
      <button type="button" class="toast-close-btn" aria-label="Tutup">&times;</button>
    `;

    const closeBtn = toast.querySelector('.toast-close-btn');
    closeBtn.addEventListener('click', () => {
      toast.remove();
    });

    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(40px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
      }
    }, duration);
  }

  /**
   * Displays a Confirmation Modal dialog.
   * @param {Object} options 
   */
  function showConfirmModal(options) {
    const {
      title = 'Konfirmasi',
      message = 'Apakah Anda yakin?',
      confirmText = 'Konfirmasi',
      cancelText = 'Batal',
      isDanger = false,
      onConfirm = () => {}
    } = options;

    let modalContainer = document.getElementById('global-confirm-modal');
    if (!modalContainer) {
      modalContainer = document.createElement('div');
      modalContainer.id = 'global-confirm-modal';
      modalContainer.className = 'modal fade';
      modalContainer.tabIndex = -1;
      modalContainer.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content modal-content-custom">
            <div class="modal-header-custom">
              <div class="modal-icon-badge ${isDanger ? 'danger' : ''}" id="modalBadgeIcon">
                <i class="bi ${isDanger ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}"></i>
              </div>
              <h5 class="modal-title-custom" id="modalCustomTitle">${escapeHtml(title)}</h5>
            </div>
            <div class="modal-body-custom" id="modalCustomMessage">${message}</div>
            <div class="modal-footer-custom" id="modalCustomFooter"></div>
          </div>
        </div>
      `;
      document.body.appendChild(modalContainer);
    } else {
      document.getElementById('modalCustomTitle').innerText = title;
      document.getElementById('modalCustomMessage').innerHTML = message;
      const badge = document.getElementById('modalBadgeIcon');
      badge.className = `modal-icon-badge ${isDanger ? 'danger' : ''}`;
      badge.innerHTML = `<i class="bi ${isDanger ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}"></i>`;
    }

    const footer = modalContainer.querySelector('#modalCustomFooter');
    footer.innerHTML = '';

    if (cancelText) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn-secondary-custom';
      cancelBtn.innerText = cancelText;
      cancelBtn.addEventListener('click', () => {
        const bsModal = bootstrap.Modal.getInstance(modalContainer);
        if (bsModal) bsModal.hide();
      });
      footer.appendChild(cancelBtn);
    }

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = isDanger ? 'btn-primary-custom bg-danger' : 'btn-primary-custom';
    confirmBtn.innerText = confirmText;
    confirmBtn.addEventListener('click', () => {
      const bsModal = bootstrap.Modal.getInstance(modalContainer);
      if (bsModal) bsModal.hide();
      if (typeof onConfirm === 'function') onConfirm();
    });
    footer.appendChild(confirmBtn);

    const bsModal = bootstrap.Modal.getOrCreateInstance(modalContainer);
    bsModal.show();
  }

  /**
   * Shows standard system SOP & guide modal.
   */
  function showHelpModal() {
    showConfirmModal({
      title: 'Panduan Evaluasi Kuantitas SupplierTrack',
      message: `
        <p><strong>PT Jidoka Result Indonesia</strong> mengevaluasi performa pemasok berdasarkan kesesuaian jumlah pesanan dan barang yang diterima:</p>
        <ul style="padding-left: 20px; line-height: 1.7;">
          <li><span class="badge-conformity badge-sesuai">Sesuai (100%)</span>: Jumlah barang diterima sama persis dengan yang dipesan.</li>
          <li><span class="badge-conformity badge-under-supply">Under-supply (&lt; 100%)</span>: Barang yang diterima kurang dari yang dipesan.</li>
          <li><span class="badge-conformity badge-over-supply">Over-supply (&gt; 100%)</span>: Barang yang diterima melebihi pesanan.</li>
        </ul>
        <p class="text-muted mb-2" style="font-size: 0.78rem;">Penerimaan parsial (bertahap) dihitung secara kumulatif untuk menentukan status akhir PO.</p>
        <div class="p-2 rounded-3 bg-light border" style="font-size: 0.75rem;">
          <i class="bi bi-keyboard me-1 text-primary"></i> <strong>Pintasan:</strong> Tekan <span class="kbd-shortcut">Ctrl + K</span> kapan saja untuk mencari PO, Pemasok, atau Barang secara cepat.
        </div>
      `,
      confirmText: 'Paham',
      cancelText: '',
      onConfirm: () => {}
    });
  }

  /**
   * Initializes page shell: guards route, injects sidebar & topbar, handles active menu & shortcuts.
   * @param {Object} [config]
   */
  function initShell(config = {}) {
    const {
      allowedRoles = [],
      pageTitle = 'Dashboard',
      activeNavId = 'dashboard'
    } = config;

    // Role Guard Check
    const isAuthorized = authModule.requireAuth(allowedRoles);
    if (!isAuthorized) {
      return;
    }

    const currentUser = authModule.getCurrentUser();

    // Inject Sidebar
    const sidebarEl = document.getElementById('app-sidebar');
    if (sidebarEl) {
      renderSidebar(sidebarEl, currentUser, activeNavId);
    }

    // Inject Topbar
    const topbarEl = document.getElementById('app-topbar');
    if (topbarEl) {
      renderTopbar(topbarEl, currentUser, pageTitle);
    }

    // Global Keyboard Shortcut: Ctrl+K / Cmd+K for Command Palette
    if (!window.__supplierTrackCmdBound) {
      window.__supplierTrackCmdBound = true;
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          openCommandPalette();
        }
      });
    }
  }

  return {
    escapeHtml: escapeHtml,
    formatIndonesianDate: formatIndonesianDate,
    formatShortIndoDate: formatShortIndoDate,
    getUserInitials: getUserInitials,
    getStatusBadgeHtml: getStatusBadgeHtml,
    getPriceBadgeHtml: getPriceBadgeHtml,
    renderProgressBar: renderProgressBar,
    buildLiveNotifications: buildLiveNotifications,
    renderSidebar: renderSidebar,
    renderTopbar: renderTopbar,
    openCommandPalette: openCommandPalette,
    showProfileModal: showProfileModal,
    showToast: showToast,
    showConfirmModal: showConfirmModal,
    showHelpModal: showHelpModal,
    initShell: initShell
  };
});
