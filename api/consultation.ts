import { readConsultation, sendConsultation } from '../server/consultation';

type ApiRequest = {
  method?: string;
  body?: unknown;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const request = readConsultation(req.body);
  if (typeof request === 'string') {
    return res.status(400).json({ error: request });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Email is not configured.' });
  }

  try {
    await sendConsultation(request, apiKey);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(502).json({
      error: 'The request could not be sent. Please try again or email info@permitengineeringgroup.com.',
    });
  }
}
