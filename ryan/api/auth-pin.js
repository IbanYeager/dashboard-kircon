const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SECRET_KEY = process.env.AUTH_SECRET || 'tunas-toyota-kc-auth-secret-key-2026-secure';
const PIN_FILE_PATH = path.join(__dirname, '.pin_secret.json');
const DEFAULT_FALLBACK_PIN = '2026';

// In-memory rate limiting map: ip -> { count: number, lockedUntil: number }
const rateLimitMap = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket ? req.socket.remoteAddress : 'unknown';
}

function getStoredPin() {
  if (process.env.DASHBOARD_PIN) {
    return String(process.env.DASHBOARD_PIN).trim();
  }
  try {
    if (fs.existsSync(PIN_FILE_PATH)) {
      const data = JSON.parse(fs.readFileSync(PIN_FILE_PATH, 'utf8'));
      if (data && data.pin) {
        return String(data.pin).trim();
      }
    }
  } catch (err) {
    console.error('Error reading pin secret file:', err);
  }
  return DEFAULT_FALLBACK_PIN;
}

function setStoredPin(newPin) {
  try {
    fs.writeFileSync(PIN_FILE_PATH, JSON.stringify({ pin: String(newPin).trim(), updatedAt: new Date().toISOString() }), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing pin secret file:', err);
    return false;
  }
}

function hashForCompare(val) {
  return crypto.createHash('sha256').update(String(val)).digest();
}

function timingSafeCheck(input, target) {
  const h1 = hashForCompare(input);
  const h2 = hashForCompare(target);
  return crypto.timingSafeEqual(h1, h2);
}

function createToken(durationHours = 12) {
  const payload = {
    authorized: true,
    iat: Date.now(),
    exp: Date.now() + durationHours * 3600 * 1000
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(body).digest('hex');
  return `${body}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', SECRET_KEY).update(body).digest('hex');
  if (signature !== expectedSig) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.authorized) return null;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

module.exports = async function handler(req, res) {
  // CORS
  if (typeof res.setHeader === 'function') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Parse Body if JSON
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  if (!body) body = {};

  const action = body.action || req.query.action || (req.method === 'GET' ? 'verify_token' : 'login');
  const ip = getClientIp(req);
  const now = Date.now();

  // Rate Limiting Check for sensitive actions (login / change_pin)
  if (action === 'login' || action === 'change_pin') {
    const limitInfo = rateLimitMap.get(ip) || { count: 0, lockedUntil: 0 };
    if (limitInfo.lockedUntil > now) {
      const waitSeconds = Math.ceil((limitInfo.lockedUntil - now) / 1000);
      const waitMinutes = Math.ceil(waitSeconds / 60);
      return res.status(429).json({
        success: false,
        message: `Akses terkunci sementara karena terlalu banyak percobaan gagal. Silakan tunggu ${waitMinutes} menit lagi.`,
        locked: true,
        retryAfterSeconds: waitSeconds
      });
    }
  }

  // ACTION 1: VERIFY TOKEN
  if (action === 'verify_token') {
    const token = body.token || req.query.token || (req.headers.authorization ? req.headers.authorization.replace('Bearer ', '') : '');
    const payload = verifyToken(token);
    if (payload) {
      return res.status(200).json({
        success: true,
        valid: true,
        expiresAt: payload.exp
      });
    } else {
      return res.status(200).json({
        success: true,
        valid: false,
        message: 'Sesi otorisasi telah berakhir atau tidak valid.'
      });
    }
  }

  // ACTION 2: LOGIN WITH PIN
  if (action === 'login') {
    const inputPin = String(body.pin || '').trim();
    if (!inputPin) {
      return res.status(400).json({ success: false, message: 'Harap masukkan PIN.' });
    }

    const currentTargetPin = getStoredPin();
    const isMatch = timingSafeCheck(inputPin, currentTargetPin);

    const limitInfo = rateLimitMap.get(ip) || { count: 0, lockedUntil: 0 };

    if (isMatch) {
      // Success -> Reset rate limit
      rateLimitMap.delete(ip);
      const token = createToken(12); // 12 hours valid
      return res.status(200).json({
        success: true,
        token: token,
        expiresAt: Date.now() + 12 * 3600 * 1000,
        message: 'PIN Otorisasi Berhasil Diverifikasi.'
      });
    } else {
      // Failed -> Increment rate limit
      limitInfo.count++;
      if (limitInfo.count >= MAX_ATTEMPTS) {
        limitInfo.lockedUntil = now + LOCKOUT_DURATION_MS;
        rateLimitMap.set(ip, limitInfo);
        return res.status(429).json({
          success: false,
          message: `PIN salah. Batas percobaan habis (${MAX_ATTEMPTS}/${MAX_ATTEMPTS}). Akses terkunci selama 15 menit.`,
          locked: true,
          retryAfterSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000)
        });
      } else {
        rateLimitMap.set(ip, limitInfo);
        const remaining = MAX_ATTEMPTS - limitInfo.count;
        return res.status(401).json({
          success: false,
          message: `PIN salah. Sisa kesempatan: ${remaining} kali percobaan.`,
          remainingAttempts: remaining
        });
      }
    }
  }

  // ACTION 3: CHANGE PIN
  if (action === 'change_pin') {
    const token = body.token || (req.headers.authorization ? req.headers.authorization.replace('Bearer ', '') : '');
    const currentPinInput = String(body.currentPin || '').trim();
    const newPinInput = String(body.newPin || '').trim();

    if (!newPinInput || newPinInput.length < 4 || newPinInput.length > 8 || !/^\d+$/.test(newPinInput)) {
      return res.status(400).json({ success: false, message: 'PIN baru harus berupa 4 hingga 8 digit angka.' });
    }

    // Require current PIN verification
    const currentTargetPin = getStoredPin();
    const isCurrentValid = timingSafeCheck(currentPinInput, currentTargetPin);

    if (!isCurrentValid) {
      return res.status(401).json({ success: false, message: 'PIN lama yang Anda masukkan salah.' });
    }

    const saved = setStoredPin(newPinInput);
    if (saved) {
      // Generate fresh token with new PIN
      const newToken = createToken(12);
      return res.status(200).json({
        success: true,
        token: newToken,
        message: 'PIN Otorisasi berhasil diperbarui. Silakan catat dan gunakan PIN baru Anda.'
      });
    } else {
      return res.status(500).json({ success: false, message: 'Gagal menyimpan PIN baru ke sistem.' });
    }
  }

  return res.status(400).json({ success: false, message: 'Aksi tidak dikenal.' });
};
