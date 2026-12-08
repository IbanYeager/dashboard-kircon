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

  function initPinAuth() {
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
