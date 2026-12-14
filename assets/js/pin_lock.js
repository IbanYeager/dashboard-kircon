/**
 * pin_lock.js
 * High-Security PIN Authentication & Auto-Lock System
 * Tunas Toyota Kiara Condong — Executive Intelligence 2026
 */

(function () {
  'use strict';

  const STORAGE_TOKEN_KEY = 'kc_dashboard_auth_token';
  const STORAGE_EXP_KEY = 'kc_dashboard_auth_exp';
  const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

  let currentPin = '';
  let isSubmitting = false;
  let inactivityTimer = null;

  // DOM Elements
  let overlayEl = null;
  let cardEl = null;
  let shieldEl = null;
  let dotsContainer = null;
  let statusMsgEl = null;
  let hiddenInput = null;
  let submitBtn = null;

  function injectFallbackOverlay() {
    if (document.getElementById('dashboardPinOverlay')) return;
    if (!document.getElementById('kc-pin-fallback-styles')) {
      const st = document.createElement('style');
      st.id = 'kc-pin-fallback-styles';
      st.textContent = `
        html.kc-pin-locked body > *:not(#dashboardPinOverlay) { filter: blur(8px); pointer-events: none; user-select: none; }
        #dashboardPinOverlay {
          position: fixed; inset: 0; z-index: 999999; display: flex; align-items: center; justify-content: center;
          background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(10px); padding: 16px;
        }
        #dashboardPinOverlay.hidden-unlocked { display: none !important; }
        .pin-auth-card {
          width: 100%; max-width: 360px; background: #ffffff; border-radius: 18px; padding: 26px 22px;
          box-shadow: 0 24px 60px rgba(0,0,0,0.35); text-align: center; font-family: 'Inter', sans-serif;
        }
        .pin-shield-wrap {
          width: 52px; height: 52px; margin: 0 auto 12px; border-radius: 14px; background: #fef2f2;
          color: #dc2626; display: flex; align-items: center; justify-content: center; font-size: 22px;
        }
        .pin-auth-card h2 { margin: 0 0 4px; font-size: 17px; font-weight: 800; color: #0f172a; }
        .pin-auth-card p { margin: 0 0 16px; font-size: 12px; color: #64748b; }
        .pin-dots { display: flex; justify-content: center; gap: 10px; margin-bottom: 14px; }
        .pin-dot { width: 13px; height: 13px; border-radius: 50%; border: 2px solid #cbd5e1; background: #f8fafc; transition: all .15s; }
        .pin-dot.filled { background: #dc2626; border-color: #dc2626; transform: scale(1.1); }
        .pin-status-msg { min-height: 18px; font-size: 11.5px; font-weight: 700; margin-bottom: 12px; color: #dc2626; }
        .pin-keypad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
        .pin-key-btn {
          height: 46px; border-radius: 10px; border: 1px solid #e2e8f0; background: #f8fafc; color: #0f172a;
          font-size: 16px; font-weight: 700; cursor: pointer; transition: background .12s;
        }
        .pin-key-btn:hover { background: #e2e8f0; }
        .pin-submit-btn {
          width: 100%; height: 42px; border: none; border-radius: 10px; background: #dc2626; color: #ffffff;
          font-size: 13px; font-weight: 800; cursor: pointer;
        }
        .pin-submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }
      `;
      document.head.appendChild(st);
    }
    const wrap = document.createElement('div');
    wrap.id = 'dashboardPinOverlay';
    wrap.innerHTML = `
      <div class="pin-auth-card" id="pinAuthCard">
        <div class="pin-shield-wrap" id="pinShieldWrap"><i class="fa-solid fa-lock"></i></div>
        <h2>Akses Terbatas Cabang</h2>
        <p>Masukkan PIN Keamanan untuk membuka dashboard</p>
        <div class="pin-dots" id="pinDotsContainer">
          <span class="pin-dot"></span><span class="pin-dot"></span><span class="pin-dot"></span>
          <span class="pin-dot"></span><span class="pin-dot"></span><span class="pin-dot"></span>
        </div>
        <div class="pin-status-msg" id="pinStatusMsg"></div>
        <input type="password" id="pinHiddenInput" maxlength="6" autocomplete="off" style="position:absolute;opacity:0;pointer-events:none;width:1px;height:1px;" />
        <div class="pin-keypad">
          <button type="button" class="pin-key-btn" data-val="1">1</button>
          <button type="button" class="pin-key-btn" data-val="2">2</button>
          <button type="button" class="pin-key-btn" data-val="3">3</button>
          <button type="button" class="pin-key-btn" data-val="4">4</button>
          <button type="button" class="pin-key-btn" data-val="5">5</button>
          <button type="button" class="pin-key-btn" data-val="6">6</button>
          <button type="button" class="pin-key-btn" data-val="7">7</button>
          <button type="button" class="pin-key-btn" data-val="8">8</button>
          <button type="button" class="pin-key-btn" data-val="9">9</button>
          <button type="button" class="pin-key-btn" id="btnPinClear" style="font-size:12px;">C</button>
          <button type="button" class="pin-key-btn" data-val="0">0</button>
          <button type="button" class="pin-key-btn" id="btnPinBack" style="font-size:13px;">&#9003;</button>
        </div>
        <button type="button" class="pin-submit-btn" id="pinSubmitBtn">Buka Dashboard</button>
      </div>
    `;
    document.body.appendChild(wrap);
  }

  function initPinAuth() {
    injectFallbackOverlay();
    overlayEl = document.getElementById('dashboardPinOverlay');
    if (!overlayEl) return;

    cardEl = document.getElementById('pinAuthCard');
    shieldEl = document.getElementById('pinShieldWrap');
    dotsContainer = document.getElementById('pinDotsContainer');
    statusMsgEl = document.getElementById('pinStatusMsg');
    hiddenInput = document.getElementById('pinHiddenInput');
    submitBtn = document.getElementById('pinSubmitBtn');

    bindEvents();
    startInactivityTracker();

    // Check existing session (prefer localStorage so refresh keeps unlocked state)
    const token = localStorage.getItem(STORAGE_TOKEN_KEY) || sessionStorage.getItem(STORAGE_TOKEN_KEY);
    const exp = parseInt(localStorage.getItem(STORAGE_EXP_KEY) || sessionStorage.getItem(STORAGE_EXP_KEY) || '0', 10);

    if (token && exp > Date.now()) {
      localStorage.setItem(STORAGE_TOKEN_KEY, token);
      localStorage.setItem(STORAGE_EXP_KEY, String(exp));
      unlockDashboard(false);
      verifyExistingToken(token);
    } else {
      document.documentElement.classList.remove('kc-pin-preunlocked');
      showLockScreen();
    }
  }

  function bindEvents() {
    // Keypad numbers
    document.querySelectorAll('.pin-key-btn[data-val]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        appendPinDigit(btn.getAttribute('data-val'));
      });
    });

    // Clear button
    const clearBtn = document.getElementById('btnPinClear');
    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearPin();
      });
    }

    // Backspace button
    const backBtn = document.getElementById('btnPinBack');
    if (backBtn) {
      backBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deletePinDigit();
      });
    }

    // Submit button
    if (submitBtn) {
      submitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleSubmit();
      });
    }

    // Keyboard listener on window (preventDefault avoids double-entry into focused hiddenInput)
    window.addEventListener('keydown', (e) => {
      if (!overlayEl || overlayEl.classList.contains('hidden-unlocked')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendPinDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        deletePinDigit();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearPin();
      }
    });

    // Focus hidden input on overlay click to trigger virtual keyboards on mobile
    if (overlayEl) {
      overlayEl.addEventListener('click', () => {
        if (hiddenInput && !overlayEl.classList.contains('hidden-unlocked')) {
          hiddenInput.focus();
        }
      });
    }

    // Fallback for mobile virtual keyboards (where keydown key is 'Unidentified') or paste
    if (hiddenInput) {
      hiddenInput.addEventListener('input', (e) => {
        if (isSubmitting) {
          e.target.value = currentPin;
          return;
        }
        const digitsOnly = String(e.target.value || '').replace(/\D/g, '').slice(0, 4);
        e.target.value = digitsOnly;
        if (digitsOnly !== currentPin) {
          currentPin = digitsOnly;
          updateDots();
          if (currentPin.length === 4) {
            setTimeout(() => {
              if (currentPin.length === 4 && !isSubmitting) handleSubmit();
            }, 150);
          }
        }
      });
    }

    // Lock Dashboard Button in Navbar
    const lockNavBtn = document.getElementById('btnLockDashboard');
    if (lockNavBtn) {
      lockNavBtn.addEventListener('click', (e) => {
        e.preventDefault();
        lockDashboard('Sesi dashboard telah dikunci.', 'info');
      });
    }
  }

  function appendPinDigit(digit) {
    if (isSubmitting || currentPin.length >= 8) return;
    currentPin += digit;
    updateDots();

    // Auto-submit on 4 digits
    if (currentPin.length === 4) {
      setTimeout(() => {
        if (currentPin.length === 4) handleSubmit();
      }, 50);
    }
  }

  function deletePinDigit() {
    if (isSubmitting || currentPin.length === 0) return;
    currentPin = currentPin.slice(0, -1);
    updateDots();
  }

  function clearPin() {
    if (isSubmitting) return;
    currentPin = '';
    updateDots();
    setStatusMsg('');
  }

  function updateDots() {
    if (!dotsContainer) return;
    const dots = dotsContainer.querySelectorAll('.pin-dot');
    dots.forEach((dot, index) => {
      dot.className = 'pin-dot';
      if (index < currentPin.length) {
        dot.classList.add('filled');
      }
    });

    if (hiddenInput) {
      hiddenInput.value = currentPin;
    }
  }

  function setStatusMsg(msg, type = '') {
    if (!statusMsgEl) return;
    statusMsgEl.textContent = msg;
    statusMsgEl.className = 'pin-status-msg ' + type;
  }

  async function handleSubmit() {
    if (isSubmitting || !currentPin) {
      setStatusMsg('Silakan masukkan PIN otorisasi.', 'error');
      triggerShake();
      return;
    }

    isSubmitting = true;
    setStatusMsg('Memverifikasi Otorisasi...', '');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const response = await fetch('/api/auth-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', pin: currentPin })
      });

      const res = await response.json();

      if (response.ok && res.success && res.token) {
        // Success — persist in localStorage + sessionStorage so refresh stays unlocked
        localStorage.setItem(STORAGE_TOKEN_KEY, res.token);
        localStorage.setItem(STORAGE_EXP_KEY, String(res.expiresAt));
        sessionStorage.setItem(STORAGE_TOKEN_KEY, res.token);
        sessionStorage.setItem(STORAGE_EXP_KEY, String(res.expiresAt));

        // Visual Success feedback
        if (shieldEl) shieldEl.className = 'pin-shield-wrap state-success';
        if (dotsContainer) {
          dotsContainer.querySelectorAll('.pin-dot').forEach(d => d.className = 'pin-dot success');
        }
        setStatusMsg('PIN terverifikasi, membuka...', 'success');

        setTimeout(() => {
          unlockDashboard(true);
        }, 150);

      } else {
        // Error
        triggerShake();
        if (dotsContainer) {
          dotsContainer.querySelectorAll('.pin-dot').forEach(d => d.className = 'pin-dot error');
        }
        setStatusMsg(res.message || 'PIN tidak sesuai. Silakan coba lagi.', 'error');

        setTimeout(() => {
          clearPin();
        }, 1000);
      }

    } catch (err) {
      console.error('Auth request error:', err);
      setStatusMsg('Gagal terhubung ke server verifikasi.', 'error');
      triggerShake();
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function triggerShake() {
    if (!cardEl) return;
    cardEl.classList.remove('shake');
    void cardEl.offsetWidth; // trigger reflow
    cardEl.classList.add('shake');
  }

  function unlockDashboard(animate = true) {
    if (!overlayEl) return;
    document.documentElement.classList.remove('kc-pin-locked');
    document.documentElement.classList.add('kc-pin-preunlocked');

    if (animate) {
      overlayEl.style.transition = 'opacity 0.18s ease';
      overlayEl.style.opacity = '0';
      setTimeout(() => {
        overlayEl.classList.add('hidden-unlocked');
        overlayEl.style.opacity = '';
      }, 180);
    } else {
      overlayEl.classList.add('hidden-unlocked');
    }

    // Trigger map resize if polreg map exists
    setTimeout(() => {
      if (window.dispatchEvent) {
        window.dispatchEvent(new Event('resize'));
      }
    }, 220);
  }

  function showLockScreen(message = '', type = 'error') {
    if (!overlayEl) return;
    document.documentElement.classList.remove('kc-pin-preunlocked');
    document.documentElement.classList.add('kc-pin-locked');
    overlayEl.classList.remove('hidden-unlocked');
    clearPin();
    if (message) {
      setStatusMsg(message, type);
    } else {
      setStatusMsg('');
    }
    if (hiddenInput) hiddenInput.focus();
  }

  function lockDashboard(message = '', type = 'info') {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_EXP_KEY);
    sessionStorage.removeItem(STORAGE_TOKEN_KEY);
    sessionStorage.removeItem(STORAGE_EXP_KEY);
    showLockScreen(message, type);
  }

  async function verifyExistingToken(token) {
    try {
      const response = await fetch('/api/auth-pin?action=verify_token&token=' + encodeURIComponent(token));
      const res = await response.json();
      if (res && res.valid) {
        unlockDashboard(false);
      } else {
        localStorage.removeItem(STORAGE_TOKEN_KEY);
        localStorage.removeItem(STORAGE_EXP_KEY);
        sessionStorage.removeItem(STORAGE_TOKEN_KEY);
        sessionStorage.removeItem(STORAGE_EXP_KEY);
        showLockScreen('Sesi Anda telah kedaluwarsa. Silakan masukkan PIN kembali.');
      }
    } catch (err) {
      // Offline fallback: if offline but exp valid, allow session
      const exp = parseInt(sessionStorage.getItem(STORAGE_EXP_KEY) || '0', 10);
      if (exp > Date.now()) {
        unlockDashboard(false);
      } else {
        showLockScreen();
      }
    }
  }

  // Inactivity Auto-Lock
  function startInactivityTracker() {
    function resetTimer() {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      // Only track if unlocked
      if (overlayEl && overlayEl.classList.contains('hidden-unlocked')) {
        inactivityTimer = setTimeout(() => {
          lockDashboard('Sesi terkunci otomatis karena tidak ada aktivitas.');
        }, INACTIVITY_TIMEOUT_MS);
      }
    }

    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'].forEach(evt => {
      window.addEventListener(evt, resetTimer, { passive: true });
    });

    resetTimer();
  }

  // Auto initialize on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPinAuth);
  } else {
    initPinAuth();
  }

  // Export functions globally if needed
  window.lockDashboard = lockDashboard;
})();
