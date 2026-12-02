import crypto from 'crypto';
import { withAuth } from '../../../lib/auth';
import { getOAuthClient, oauthConfigured, DRIVE_SCOPE } from '../../../lib/googleAuth';

export function redirectUri(req) {
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return `${proto}://${req.headers.host}/api/oauth/callback`;
}

export const STATE_COOKIE = 'oblik_oauth_state';

/*
 * Крок 1 разової авторизації: ведемо користувача на згоду Google.
 *
 * Лише адміністратор: refresh-токен, який видає крок 2, вирішує, на чий
 * Диск ідуть фото. І з `state`: без нього адміністраторові можна підсунути
 * посилання на callback із кодом від чужого акаунта — сторінка показала б
 * чужий токен як «ваш», і фото після вставки в env пішли б на чужий Диск.
 */
export default withAuth(async (req, res) => {
  if (!oauthConfigured()) {
    return res.status(503).json({
      error: 'Не задані GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET. '
        + 'Створіть OAuth-клієнт у Google Cloud Console і додайте ці змінні.',
    });
  }

  const state = crypto.randomBytes(24).toString('hex');
  res.setHeader('Set-Cookie',
    `${STATE_COOKIE}=${state}; Path=/api/oauth; HttpOnly; SameSite=Lax; Max-Age=600; Secure`);
  const client = getOAuthClient(redirectUri(req));
  const url = client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // потрібно, щоб Google точно віддав refresh-токен
    scope: [DRIVE_SCOPE],
    state,
  });
  res.redirect(302, url);
}, { adminOnly: true });
