const PREBUILT_VOICES = [
  { name: 'Achernar', style: 'Soft / Lembut' },
  { name: 'Achird', style: 'Friendly / Ramah' },
  { name: 'Algenib', style: 'Gravelly / Serak Berat' },
  { name: 'Algieba', style: 'Smooth / Halus' },
  { name: 'Alnilam', style: 'Firm / Tegas' },
  { name: 'Aoede', style: 'Breezy / Santai' },
  { name: 'Autonoe', style: 'Bright / Cerah' },
  { name: 'Callirrhoe', style: 'Easy-going / Rileks' },
  { name: 'Charon', style: 'Informative / Informatif' },
  { name: 'Despina', style: 'Smooth / Lembut Mengalir' },
  { name: 'Enceladus', style: 'Breathy / Berbisik Halus' },
  { name: 'Erinome', style: 'Clear / Jernih' },
  { name: 'Fenrir', style: 'Excitable / Bersemangat' },
  { name: 'Gacrux', style: 'Mature / Dewasa' },
  { name: 'Iapetus', style: 'Clear / Tegas & Jelas' },
  { name: 'Kore', style: 'Firm / Tegas & Profesional' },
  { name: 'Laomedeia', style: 'Upbeat / Ceria' },
  { name: 'Leda', style: 'Youthful / Muda & Segar' },
  { name: 'Orus', style: 'Firm / Berwibawa' },
  { name: 'Puck', style: 'Upbeat / Ceria & Energik' },
  { name: 'Pulcherrima', style: 'Forward / Ekspresif' },
  { name: 'Rasalgethi', style: 'Informative / Narator' },
  { name: 'Sadachbia', style: 'Lively / Hidup & Dinamis' },
  { name: 'Sadaltager', style: 'Knowledgeable / Edukatif' },
  { name: 'Schedar', style: 'Even / Seimbang' },
  { name: 'Sulafat', style: 'Warm / Hangat' },
  { name: 'Umbriel', style: 'Easy-going / Kalem' },
  { name: 'Vindemiatrix', style: 'Gentle / Halus & Tenang' },
  { name: 'Zephyr', style: 'Bright / Cerah & Jelas' },
  { name: 'Zubenelgenubi', style: 'Casual / Kasual' },
];

const ALLOWED_MODELS = new Set([
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
]);

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function parseMimeAudioParams(mimeType) {
  const lower = (mimeType || '').toLowerCase();
  const rateMatch = lower.match(/rate=(\d+)/);
  const channelsMatch = lower.match(/channels=(\d+)/);
  const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
  const channels = channelsMatch ? parseInt(channelsMatch[1], 10) : 1;
  const bitsPerSample = lower.includes('l8') ? 8 : 16;
  return {
    isRawPcm: lower.includes('audio/l16') || lower.includes('audio/pcm') || lower.includes('audio/l8'),
    sampleRate: Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 24000,
    channels: Number.isFinite(channels) && channels > 0 ? channels : 1,
    bitsPerSample,
  };
}

function wrapPcmAsWav(pcmBuffer, sampleRate, channels, bitsPerSample) {
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export default async function handler(req, res) {
  const apiKey = process.env.GEMINI_API_KEY;

  // GET /api/tts -> mengembalikan daftar suara yang tersedia
  if (req.method === 'GET') {
    if (!apiKey || apiKey.trim() === '' || apiKey === 'AIza_your_gemini_api_key_here') {
      return res.status(200).json({
        success: true,
        source: 'prebuilt',
        voices: PREBUILT_VOICES,
      });
    }

    try {
      const voicesResp = await fetch('https://generativelanguage.googleapis.com/v1beta/voices?type=prebuilt', {
        headers: { 'x-goog-api-key': apiKey },
      });

      if (voicesResp.ok) {
        const voicesData = await voicesResp.json();
        const apiVoices = Array.isArray(voicesData.voices) ? voicesData.voices : [];
        if (apiVoices.length > 0) {
          const prebuiltMap = new Map(PREBUILT_VOICES.map((v) => [v.name.toLowerCase(), v.style]));
          const mapped = apiVoices.map((v) => {
            const rawName = v.name || v.voiceId || v.displayName || '';
            const shortName = rawName.includes('/') ? rawName.split('/').pop() : rawName;
            const knownStyle = prebuiltMap.get(shortName.toLowerCase());
            const extra = [v.gender, v.languageCode].filter(Boolean).join(' • ');
            return {
              name: shortName,
              style: knownStyle || extra || 'Gemini Voice',
            };
          }).filter((v) => v.name);

          if (mapped.length > 0) {
            return res.status(200).json({
              success: true,
              source: 'api',
              voices: mapped,
            });
          }
        }
      }
    } catch {
      // Fallback ke daftar suara bawaan
    }

    return res.status(200).json({
      success: true,
      source: 'prebuilt',
      voices: PREBUILT_VOICES,
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Metode HTTP tidak diizinkan. Gunakan GET atau POST.',
    });
  }

  if (!apiKey || apiKey.trim() === '' || apiKey === 'AIza_your_gemini_api_key_here') {
    return res.status(500).json({
      success: false,
      error: 'GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan API Key Google AI Studio di file .env atau Environment Variables Vercel.',
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return res.status(400).json({
      success: false,
      error: 'Body request JSON tidak valid.',
    });
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const style = typeof body.style === 'string' ? body.style.trim() : '';
  const voiceName = typeof body.voiceName === 'string' && body.voiceName.trim()
    ? body.voiceName.trim()
    : 'Kore';
  const requestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  const model = ALLOWED_MODELS.has(requestedModel)
    ? requestedModel
    : 'gemini-2.5-flash-preview-tts';

  if (!text) {
    return res.status(400).json({
      success: false,
      error: 'Teks tidak boleh kosong.',
    });
  }

  if (text.length > 5000) {
    return res.status(400).json({
      success: false,
      error: 'Teks terlalu panjang dalam satu permintaan (maksimal 5000 karakter per bagian).',
    });
  }

  const promptText = style ? `${style}: ${text}` : text;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const geminiResp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: promptText }],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      }),
    });

    const rawRespText = await geminiResp.text();
    let geminiData = null;
    try {
      geminiData = JSON.parse(rawRespText);
    } catch {
      // Non-JSON response
    }

    if (!geminiResp.ok) {
      const apiMsg = geminiData?.error?.message || rawRespText.slice(0, 200);
      if (geminiResp.status === 401 || geminiResp.status === 403) {
        return res.status(401).json({
          success: false,
          error: `Autentikasi Gemini API gagal: ${apiMsg || 'Periksa kembali GEMINI_API_KEY.'}`,
        });
      }
      if (geminiResp.status === 429) {
        return res.status(429).json({
          success: false,
          error: 'Batas permintaan (rate limit) Gemini API tercapai. Silakan coba beberapa saat lagi.',
        });
      }
      return res.status(geminiResp.status).json({
        success: false,
        error: `Gemini API Error (${geminiResp.status}): ${apiMsg || 'Gagal menghasilkan suara.'}`,
      });
    }

    const parts = geminiData?.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => p?.inlineData?.data);

    if (!audioPart) {
      const textFallback = parts.find((p) => p?.text)?.text;
      return res.status(502).json({
        success: false,
        error: textFallback
          ? `Model tidak mengembalikan audio: ${textFallback}`
          : 'Gemini API tidak mengembalikan data audio.',
      });
    }

    const rawMime = audioPart.inlineData.mimeType || 'audio/L16;rate=24000';
    const rawBuffer = Buffer.from(audioPart.inlineData.data, 'base64');
    const audioParams = parseMimeAudioParams(rawMime);

    const outputBuffer = audioParams.isRawPcm
      ? wrapPcmAsWav(rawBuffer, audioParams.sampleRate, audioParams.channels, audioParams.bitsPerSample)
      : rawBuffer;
    const outputMime = audioParams.isRawPcm ? 'audio/wav' : rawMime;

    res.setHeader('Content-Type', outputMime);
    res.setHeader('Content-Length', outputBuffer.length);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(outputBuffer);
  } catch (err) {
    console.error('Error saat memproses TTS Gemini:', err);
    return res.status(500).json({
      success: false,
      error: `Terjadi kesalahan internal server: ${err.message || 'Gagal menghasilkan suara.'}`,
    });
  }
}
