"use server"

export async function analyzeAction(prevState, formData) {
  const imageDataUrl = String(formData.get("image") || "");
  const rid = String(formData.get("rid") || "");

  if (!imageDataUrl) {
    return { ok: false, html: "<p>Tidak ada foto. Tolong foto terlebih dahulu!</p>", rid };
  }

  const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
  if (!OPENROUTER_API_KEY) {
    return { ok: false, html: "<p>API Key belum dikonfigurasi. Tambahkan OPENROUTER_API_KEY di file .env</p>", rid };
  }

  // Daftar model vision GRATIS di OpenRouter (dicoba urut, skip jika 429/503)
  const MODELS = [
    "google/gemma-3-27b-it:free",                    // Pilihan utama — Gemma 3 27B vision
    "google/gemma-4-31b-it:free",                    // Gemma 4 31B — multimodal terbaru
    "google/gemma-4-26b-a4b-it:free",               // Gemma 4 26B — arsitektur MoE
    "google/gemma-3-12b-it:free",                    // Gemma 3 12B — lebih ringan
    "nvidia/nemotron-nano-12b-v2-vl:free",          // NVIDIA 12B — vision-language
    "google/gemma-3-4b-it:free",                     // Gemma 3 4B — paling ringan/cepat
  ];
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

  const instruction = `
    Peran: Anda adalah "AuraReader", seorang analis wajah dan peramal modern yang cerdas, tegas, namun selalu suportif.
    Tugas: Lakukan analisis wajah/pose untuk tujuan hiburan.

    ATURAN KETAT:
    1. Keluarkan HASIL HANYA dalam format HTML valid.
    2. DILARANG KERAS menggunakan blok kode markdown (seperti \`\`\`html). Langsung mulai dengan tag HTML.
    3. DILARANG menggunakan <style> eksternal atau inline.
    4. Jangan minta data lahir, hindari hal sensitif, SARA, dan klaim medis/keuangan.
    5. Jika terdeteksi lebih dari 1 orang, fokus HANYA pada wajah yang paling besar/tengah.

    JIKA TIDAK ADA MANUSIA (Keluarkan persis seperti ini):
    <p>Tidak terdeteksi orang. Tolong pastikan Anda berada di dalam bingkai kamera dan ambil foto lagi.</p>

    JIKA ADA MANUSIA (Isi semua bagian di bawah secara singkat dan natural):
    <section>
      <h2>😊 Ekspresi Wajah</h2>
      <ul>
        <li>Emosi dominan: (mis. senyum tipis/ceria/tenang/fokus)</li>
        <li>Arah pandang & gestur: (menghadap kamera/menoleh; bahu rileks/tegang)</li>
        <li>Nuansa umum: (rapi/kasual/enerjik)</li>
      </ul>
    </section>
    <section>
      <h2>🔮 Ramalan dari Wajah</h2>
      <article>
        <h3>💼 Pekerjaan/Karier</h3>
        <p><strong>Indikator:</strong> (1-2 poin dari ekspresi/pose)</p>
        <p><strong>Ramalan:</strong> (1-2 kalimat tegas tentang arah/peluang kerja)</p>
      </article>
      <article>
        <h3>❤️ Jodoh/Cinta</h3>
        <p><strong>Indikator:</strong> (1 poin dari bahasa tubuh/kerapian)</p>
        <p><strong>Ramalan:</strong> (1-2 kalimat positif, tidak deterministik)</p>
      </article>
      <article>
        <h3>📈 Masa Depan (1-2 tahun)</h3>
        <p><strong>Indikator:</strong> (1 poin ketekunan/optimisme dari raut muka)</p>
        <p><strong>Ramalan:</strong> (1-2 kalimat target realistis)</p>
      </article>
      <article>
        <h3>🧭 Sikap & Kepribadian</h3>
        <p><strong>Ciri Tampak:</strong> (2-3 butir, mis. disiplin, hangat, percaya diri)</p>
      </article>
      <article>
        <h3>🍀 Keberuntungan Minggu Ini</h3>
        <p><strong>Angka:</strong> [1-99], <strong>Warna:</strong> [1 warna], <strong>Skala:</strong> [0-10]</p>
        <p><strong>Tips Singkat:</strong> (1 kalimat praktis)</p>
      </article>
    </section>
    <section>
      <h2>✅ Rekomendasi Cepat</h2>
      <ol>
        <li>(To-do 1 yang relevan dengan hasil analisis)</li>
        <li>(To-do 2 yang relevan dengan hasil analisis)</li>
        <li>(To-do 3 yang relevan dengan hasil analisis)</li>
      </ol>
    </section>
  `;

  const headers = {
    "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
    "Content-Type": "application/json",
    "HTTP-Referer": siteUrl,
    "X-Title": "CuyFace - Predict Your Face"
  };

  let lastError = "Semua model sedang tidak tersedia. Coba lagi nanti.";

  // Loop: coba setiap model, skip jika kelebihan permintaan (429/503)
  for (const model of MODELS) {
    const body = {
      model,
      messages: [
        {
          role: "system",
          content: "Anda adalah asisten analisis foto wajah. Keluarkan hanya HTML ringkas dan aman."
        },
        {
          role: "user",
          content: [
            { type: "text", text: instruction },
            { type: "image_url", image_url: { url: imageDataUrl } }
          ]
        }
      ],
      max_tokens: 900,
      temperature: 0.2
    };

    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        cache: "no-store"
      });

      // Jika 429 atau 503 → model sedang sibuk, coba model berikutnya
      if (res.status === 429 || res.status === 503) {
        const text = await res.text();
        console.warn(`[analyzeAction] Model ${model} sibuk (${res.status}), coba model berikutnya...`);
        lastError = `Model ${model} sibuk. Mencoba model lain...`;
        continue;
      }

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`[analyzeAction] API Error ${res.status} (${model}):`, errorText);
        let detail = "";
        try { detail = JSON.parse(errorText)?.error?.message ?? ""; } catch {}
        lastError = `Error ${res.status}${detail ? `: ${detail}` : ". Coba lagi."}`;
        continue;
      }

      const data = await res.json();
      const html = String(data?.choices?.[0]?.message?.content ?? "");
      console.log(`[analyzeAction] Berhasil menggunakan model: ${model}`);
      return { ok: true, html, rid };

    } catch (error) {
      console.error(`[analyzeAction] Fetch error (${model}):`, error);
      lastError = "Koneksi terputus. Periksa internet Anda.";
      continue;
    }
  }

  // Semua model gagal
  return { ok: false, html: `<p>${lastError}</p>`, rid };
}