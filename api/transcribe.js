import formidable from 'formidable';
import fs from 'fs';

// Nonaktifkan bodyParser bawaan Vercel agar formidable dapat memproses multipart/form-data
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  // Hanya menerima metode POST
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Metode HTTP tidak diizinkan. Silakan gunakan metode POST.',
    });
  }

  // Validasi GROQ_API_KEY di environment variable
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'gsk_your_groq_api_key_here') {
    return res.status(500).json({
      success: false,
      error: 'GROQ_API_KEY belum dikonfigurasi di server. Silakan buat file .env atau tambahkan di Environment Variables Vercel.',
    });
  }

  const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB (Batas Groq API)

  const form = formidable({
    maxFileSize: MAX_FILE_SIZE,
    keepExtensions: true,
  });

  let uploadedFile = null;

  try {
    const [fields, files] = await form.parse(req);

    // Ambil file yang diunggah
    uploadedFile = Array.isArray(files.file) ? files.file[0] : files.file;

    if (!uploadedFile) {
      return res.status(400).json({
        success: false,
        error: 'Tidak ada file audio atau video yang diunggah. Mohon pilih file terlebih dahulu.',
      });
    }

    // Ambil pilihan bahasa jika ada
    const rawLanguage = Array.isArray(fields.language) ? fields.language[0] : fields.language;
    const language = rawLanguage && rawLanguage !== 'auto' ? rawLanguage.trim() : null;

    // Baca file dan buat payload multipart untuk Groq API
    const fileBuffer = fs.readFileSync(uploadedFile.filepath);
    const mimeType = uploadedFile.mimetype || 'audio/mpeg';
    const originalFilename = uploadedFile.originalFilename || 'audio.mp3';

    const groqFormData = new FormData();
    const audioBlob = new Blob([fileBuffer], { type: mimeType });
    groqFormData.append('file', audioBlob, originalFilename);
    groqFormData.append('model', 'whisper-large-v3-turbo');
    groqFormData.append('response_format', 'verbose_json');

    if (language) {
      groqFormData.append('language', language);
    }

    // Kirim request ke Groq Whisper API
    const groqResponse = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
      body: groqFormData,
    });

    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      let errorData = null;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        // Abaikan parse error
      }

      const groqMsg = errorData?.error?.message || errorText;

      if (groqResponse.status === 413) {
        return res.status(413).json({
          success: false,
          error: 'Ukuran file melebihi batas maksimal 25 MB yang didukung oleh Groq Whisper API.',
        });
      }

      if (groqResponse.status === 429) {
        return res.status(429).json({
          success: false,
          error: 'Batas permintaan (rate limit) Groq API tercapai. Silakan coba beberapa saat lagi.',
        });
      }

      if (groqResponse.status === 401 || groqResponse.status === 403) {
        return res.status(401).json({
          success: false,
          error: 'Autentikasi ke Groq API gagal. Periksa apakah GROQ_API_KEY valid dan aktif.',
        });
      }

      return res.status(groqResponse.status).json({
        success: false,
        error: `Groq API Error (${groqResponse.status}): ${groqMsg || 'Gagal memproses transkripsi.'}`,
      });
    }

    const data = await groqResponse.json();

    return res.status(200).json({
      success: true,
      text: data.text || '',
      segments: data.segments || [],
      duration: data.duration,
      language: data.language,
    });
  } catch (err) {
    console.error('Error saat memproses transkripsi:', err);

    // Tangani error batas ukuran file dari formidable
    if (err.code === 1009 || (err.message && err.message.toLowerCase().includes('maxfilesize'))) {
      return res.status(413).json({
        success: false,
        error: 'File terlalu besar! Batas maksimal ukuran file audio/video adalah 25 MB.',
      });
    }

    return res.status(500).json({
      success: false,
      error: `Terjadi kesalahan internal server: ${err.message || 'Gagal memproses file.'}`,
    });
  } finally {
    // Bersihkan file sementara setelah selesai
    if (uploadedFile?.filepath && fs.existsSync(uploadedFile.filepath)) {
      try {
        fs.unlinkSync(uploadedFile.filepath);
      } catch (cleanupErr) {
        console.warn('Gagal menghapus file sementara:', cleanupErr);
      }
    }
  }
}
