const MODEL_ENDPOINTS = {
  'wan-2.1': {
    t2v: 'https://fal.run/fal-ai/wan-t2v',
    i2v: 'https://fal.run/fal-ai/wan-i2v',
  },
  'kling-1.6': {
    t2v: 'https://fal.run/fal-ai/kling-video/v1.6/standard/text-to-video',
    i2v: 'https://fal.run/fal-ai/kling-video/v1.6/standard/image-to-video',
  },
  'minimax-hailuo': {
    t2v: 'https://fal.run/fal-ai/minimax/video-01',
    i2v: 'https://fal.run/fal-ai/minimax/video-01/image-to-video',
  },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Gunakan metode POST' });
  }

  const falKey = process.env.FAL_KEY;
  if (!falKey) {
    return res.status(500).json({ error: 'FAL_KEY belum diatur di Environment Variables Vercel.' });
  }

  try {
    const {
      prompt,
      negativePrompt,
      model = 'wan-2.1',
      aspectRatio = '16:9',
      duration = '5 Detik',
      imageUrl,
    } = req.body || {};

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt tidak boleh kosong.' });
    }

    const selected = MODEL_ENDPOINTS[model] || MODEL_ENDPOINTS['wan-2.1'];
    const targetUrl = imageUrl ? selected.i2v : selected.t2v;

    const payload = { prompt };
    if (model === 'minimax-hailuo') {
      payload.prompt_optimizer = true;
    } else {
      if (negativePrompt) payload.negative_prompt = negativePrompt;
      payload.aspect_ratio = aspectRatio;
    }
    if (model === 'kling-1.6') {
      payload.duration = duration === '10 Detik' ? '10' : '5';
    }
    if (imageUrl) {
      payload.image_url = imageUrl;
    }

    const falRes = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await falRes.json();
    if (!falRes.ok || !data?.video?.url) {
      return res.status(falRes.status || 502).json({
        error: data?.detail || 'Server fal.ai gagal merender video MP4.',
      });
    }

    return res.status(200).json({ videoUrl: data.video.url });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Kesalahan internal server proxy.' });
  }
}