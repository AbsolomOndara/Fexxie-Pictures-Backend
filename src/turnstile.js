const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const normalizeHostname = (value) => {
  const input = String(value || '').trim().toLowerCase();
  if (!input) return '';
  try {
    const url = new URL(input.includes('://') ? input : `https://${input}`);
    return url.hostname.replace(/\.$/, '');
  } catch {
    return input.split(/[/?#]/, 1)[0].replace(/:\d+$/, '').replace(/\.$/, '');
  }
};

export function turnstileProtection(expectedAction) {
  return async (req, res, next) => {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      if (process.env.NODE_ENV !== 'production') return next();
      return res.status(503).json({ message: 'Cloudflare signup verification is not configured on the server.' });
    }

    const token = String(req.body?.turnstileToken || '').trim();
    if (!token) return res.status(400).json({ message: 'Complete the Cloudflare security check and try again.' });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const form = new URLSearchParams({ secret, response: token });
      const ip = req.headers['cf-connecting-ip'] || req.ip;
      if (ip) form.set('remoteip', ip);
      const response = await fetch(VERIFY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form,
        signal: controller.signal,
      });
      if (!response.ok) return res.status(503).json({ message: 'Cloudflare could not verify this request. Please try again.' });
      const result = await response.json();
      if (!result.success) return res.status(400).json({ message: 'Cloudflare could not verify you. Refresh the security check and try again.' });
      if (result.action !== expectedAction) return res.status(400).json({ message: 'The security check expired. Please complete it again.' });

      const allowedHostnames = (process.env.TURNSTILE_EXPECTED_HOSTNAMES || '')
        .split(',').map(normalizeHostname).filter(Boolean);
      const verifiedHostname = normalizeHostname(result.hostname);
      if (allowedHostnames.length && !allowedHostnames.includes(verifiedHostname)) {
        console.warn('Turnstile hostname mismatch:', { verifiedHostname, allowedHostnames });
        return res.status(400).json({ message: 'The security check hostname does not match this site. In Render, update TURNSTILE_EXPECTED_HOSTNAMES to the exact deployed site hostname, or leave it blank to rely on your Cloudflare widget hostname restrictions.' });
      }
      next();
    } catch (error) {
      console.error('Cloudflare Turnstile verification failed:', error.name === 'AbortError' ? 'verification timed out' : error.message);
      return res.status(503).json({ message: 'Cloudflare verification is temporarily unavailable. Please try again.' });
    } finally {
      clearTimeout(timeout);
    }
  };
}
