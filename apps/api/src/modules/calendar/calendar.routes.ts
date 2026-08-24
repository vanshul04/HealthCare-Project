import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../../middleware/auth';
import { CalendarService } from './calendar.service';
import { prisma } from '../../utils/prisma';

const router = Router();

router.get('/connect', authenticateToken, (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not logged in' } });
  }
  const url = CalendarService.getAuthUrl(req.user.id);
  return res.json({ success: true, data: { url } });
});

router.get('/callback', async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!code || typeof code !== 'string' || !state || typeof state !== 'string') {
      return res.status(400).send('Missing code or state parameter');
    }

    await CalendarService.handleCallback(code, state);
    return res.send(`
      <html>
        <body style="font-family: Arial; text-align: center; padding-top: 50px;">
          <h2>Google Calendar Connected Successfully!</h2>
          <p>You can close this window and return to the application.</p>
          <script>
            setTimeout(function() { window.close(); }, 2000);
          </script>
        </body>
      </html>
    `);
  } catch (error: any) {
    return res.status(500).send(`Failed to connect Google Calendar: ${error.message}`);
  }
});

router.delete('/disconnect', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ success: false });

    await prisma.calendarConnection.deleteMany({
      where: { userId: req.user.id },
    });

    return res.json({ success: true, data: { message: 'Disconnected Google Calendar' } });
  } catch (error) {
    return res.status(500).json({ success: false, error: { message: 'Disconnect failed' } });
  }
});

export default router;
