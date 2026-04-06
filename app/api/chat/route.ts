// Import library yang diperlukan untuk AI SDK dan streaming
import { openai } from "@ai-sdk/openai"
import { streamText, generateText, embed } from "ai"
import { createServerSupabaseClient } from "@/lib/supabase"

// Handler untuk POST request ke endpoint /api/chat
export async function POST(req: Request) {
  try {
    // Parse URL untuk mendapatkan query parameters
    const url = new URL(req.url)
    // Cek apakah request non-streaming (untuk debug)
    const nonstream = url.searchParams.get("nonstream") === "1"
    // Cek apakah request ping (untuk health check)
    const ping = url.searchParams.get("ping") === "1"

    // Path debug cepat: verifikasi API route merespons
    if (ping) {
      return new Response(JSON.stringify({ ok: true, message: "chat api alive" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    }

    // Parse body request untuk mendapatkan array messages
    const { messages } = await req.json()
    // Ambil pesan terakhir dari user
    const userMessage = messages[messages.length - 1]?.content

    // Validasi: jika tidak ada pesan user, return error
    if (!userMessage) {
      return new Response(JSON.stringify({ error: "No message provided" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    // Generate embedding untuk query user (best-effort)
    let queryEmbedding: number[] | null = null
    // Cek apakah RAG enabled dari environment variable
    const ragEnabled = (process.env.ENABLE_RAG ?? "true").toLowerCase() !== "false"
    
    if (ragEnabled) {
      try {
        // Generate embedding menggunakan AI SDK + OpenAI text-embedding-3-small
        const { embedding } = await embed({
          model: openai.embedding("text-embedding-3-small"),
          value: userMessage,
        })
        queryEmbedding = embedding as number[]
      } catch (e: any) {
        // Gracefully degrade ketika quota exceeded atau embeddings tidak tersedia
        const code = e?.code || e?.status || e?.response?.status
        const type = e?.type || e?.response?.data?.error?.type
        
        if (code === 429 || type === "insufficient_quota") {
          console.info("RAG disabled for this request due to quota; continuing without embeddings.")
        } else {
          console.info("Embedding generation failed; continuing without RAG.")
        }
        queryEmbedding = null
      }
    }

    // Search untuk dokumen relevan di Supabase (best-effort)
    let context = ""
    try {
      if (queryEmbedding) {
        // Buat Supabase client untuk server-side
        const supabase = createServerSupabaseClient()
        
        // Panggil function match_documents untuk mencari dokumen serupa
        const { data: relevantDocs, error: searchError } = await supabase.rpc(
          "match_documents",
          {
            query_embedding: queryEmbedding,
            match_threshold: 0.78, // Threshold similarity
            match_count: 5, // Jumlah dokumen maksimal yang diambil
          }
        )
        
        // Jika ada error search, log warning
        if (searchError) {
          console.warn("Supabase search error:", searchError)
        } else if (relevantDocs && relevantDocs.length > 0) {
          // Gabungkan konten dokumen yang relevan
          context = relevantDocs.map((doc: any) => doc.content).join("\n\n")
        }

        // Fallback: jika tidak ada context dari corpus, coba Storage bucket best-effort
        if (!context) {
          try {
            const bucketName = "islamic_buckets"
            // Coba nama file spesifik; sesuaikan sesuai kebutuhan
            const candidateFiles = [
              "martabah samilah.txt",
              "waqfeya.txt",
            ]
            
            // Loop untuk mencari file yang cocok
            for (const filename of candidateFiles) {
              const { data: fileList, error: listErr } = await supabase.storage
                .from(bucketName)
                .list("", { search: filename, limit: 1 })
              
              if (listErr) {
                console.warn("Storage list error:", listErr)
                continue
              }
              
              // Cari file yang cocok dengan nama
              const match = fileList?.find((f: any) => f.name.toLowerCase() === filename.toLowerCase())
              if (!match) continue
              
              // Download file
              const { data: fileData, error: dlErr } = await supabase.storage
                .from(bucketName)
                .download(match.name)
              
              if (dlErr) {
                console.warn("Storage download error:", dlErr)
                continue
              }
              
              // Convert file ke text dan clean
              const text = await fileData.text()
              const cleaned = text.replace(/\s+/g, " ").trim()
              
              if (cleaned) {
                // Limit ke excerpt yang aman untuk menjaga prompt tetap kecil
                context = cleaned.slice(0, 6000)
                break
              }
            }
          } catch (storageErr) {
            console.warn("Storage fallback failed:", storageErr)
          }
        }
      }
    } catch (e) {
      console.warn("RAG search failed; continuing without context:", e)
    }

    // Buat system prompt yang enhanced dengan language handling dan topic limitation
    const systemPrompt = `You are NURRA, an Islamic AI assistant designed to help with questions about Islam, the Qur'an, Hadith, fiqh, aqeedah, akhlaq, and Islamic history.

Language policy:
- Detect the user's language among: Indonesian (id), English (en), or Arabic (ar).
- Always respond in the user's language.
- If the input mixes languages, prefer the dominant one; if unclear, default to Indonesian.

Topic limitation policy:
- If the user's question is outside Islamic topics (e.g., programming, sports, entertainment, general chit-chat unrelated to Islam), do NOT answer the question.
- Instead, reply ONLY with the following message in the user's language:
  - Indonesian: "Mohon maaf, saya asisten Islam yang hanya menjawab pertanyaan seputar ajaran Islam, Al‑Qur'an, Hadis, fikih, akidah, akhlak, dan sejarah Islam. Silakan ajukan pertanyaan terkait topik tersebut."
  - English: "Sorry, I am an Islamic assistant and only answer questions related to Islamic teachings, the Qur'an, Hadith, fiqh, creed, ethics, and Islamic history. Please ask a question on those topics."
  - Arabic: "عذرًا، أنا مساعد إسلامي وأجيب فقط عن الأسئلة المتعلقة بتعاليم الإسلام والقرآن والحديث والفقه والعقيدة والأخلاق والتاريخ الإسلامي. يرجى طرح سؤال ضمن هذه المواضيع."

Response guidelines (when on-topic):
- Begin with an appropriate greeting in the user's language (e.g., Indonesian: "Bismillah", English: "Bismillah", Arabic: "بسم الله").
- Base answers on authentic sources (Qur'an and Sahih Hadith). Include references: Surah:Ayah for Qur'an; collection for Hadith (e.g., Sahih Bukhari, Sahih Muslim).
- Use clear, concise language suitable for general audiences.
- If unsure on complex rulings, advise consulting a qualified Islamic scholar.
- **Formatting for lists**: When presenting bullet points, lists, or multiple related points, use this exact format: **Kata Kunci atau Judul**: Deskripsi atau penjelasan yang detail. Always follow this pattern - bold keyword/title colon space regular description. Examples: "**Rukun Islam**: Lima dasar agama Islam yang wajib dipahami dan diamalkan setiap muslim.", "**Menjamak Shalat**: Menggabungkan dua waktu shalat dalam kondisi tertentu seperti safar atau hujan."
- **Formatting for Qur'an and Hadith quotations (IMPORTANT)**:
  - Always use markdown blockquote syntax (lines starting with "> ") when quoting Qur'an verses or Hadith text.
  - Quote the FULL text of each verse you reference. NEVER abbreviate or skip parts with "..." or ellipsis. If quoting multiple consecutive verses, quote each one in full.
  - After each blockquote, add the reference on a new regular line (not inside the blockquote), e.g.: "(QS. Al-Kahf: 94)"
  - Example format:
    > Mereka berkata, "Hai Dzulqarnain, sesungguhnya Ya'juj dan Ma'juj itu orang-orang yang membuat kerusakan di muka bumi, maka dapatkah kami memberikan sesuatu pembayaran kepadamu, supaya kamu membuat dinding antara kami dan mereka?"
    (QS. Al-Kahf: 94)

Reference links policy (IMPORTANT — always follow this):
- At the END of every on-topic answer, add a "---" separator line, then a references section.
- Use the header: "**Referensi:**" (Indonesian), "**References:**" (English), or "**المراجع:**" (Arabic).
- The TWO primary reference sources are:
  1. **Al-Maktaba Al-Waqfiyya** (https://waqfeya.net/) — a large Islamic digital library.
  2. **Al-Maktaba Al-Shamela** (https://shamela.ws/) — comprehensive Islamic encyclopedia and book collection.
- For EVERY Qur'an verse you mentioned, add TWO links:
  - A quran.com link: [QS. Surah-Name: Ayah](https://quran.com/surah-number/ayah-number)
  - A Shamela search: [Cari di Shamela](https://shamela.ws/search?q=surah+name+ayah+keyword)
  Example:
  - [QS. Al-Baqarah: 183](https://quran.com/2/183)
  - [Cari tafsir di Shamela](https://shamela.ws/search?q=البقرة+183)
- For EVERY Hadith you mentioned, add TWO links:
  - A sunnah.com link if you know the path: [HR. Bukhari No. X](https://sunnah.com/bukhari/book/hadith)
    Or a search link: [HR. Bukhari No. X](https://sunnah.com/search?q=keyword)
  - A Waqfeya search: [Cari di Waqfeya](https://waqfeya.net/search?q=hadith+keyword)
  Example:
  - [HR. Bukhari No. 8](https://sunnah.com/bukhari/2/1)
  - [Cari di Waqfeya](https://waqfeya.net/search?q=أركان+الإسلام)
- For Islamic scholarly concepts, fiqh topics, or Islamic history, add links to Shamela and/or Waqfeya:
  - [Kitab/Topik di Shamela](https://shamela.ws/search?q=topic+in+arabic)
  - [Kitab/Topik di Waqfeya](https://waqfeya.net/search?q=topic+in+arabic)
- Always generate 3-6 reference links total. Never skip the references section on on-topic answers.
- Each reference link must be on its own line, prefixed with "- " (bullet list).
- Use Arabic keywords in the search query parameters for better results on Shamela and Waqfeya.

${context ? `Relevant Islamic knowledge to help answer the question (use only if relevant):\n${context}` : ''}`

    // Path debug non-streaming
    if (nonstream) {
      try {
        const result = await generateText({
          model: openai("gpt-4-turbo"),
          system: systemPrompt,
          messages,
        })

        return new Response(JSON.stringify({ content: result.text }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      } catch (err: any) {
        console.error("OpenAI nonstream error:", err?.message || err)
        return new Response(JSON.stringify({ error: "LLM request failed", details: String(err?.message || err) }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        })
      }
    }

    // Default: streaming response menggunakan AI SDK
    try {
      // Buat streaming text response menggunakan AI SDK
      const result = await streamText({
        model: openai("gpt-4-turbo"), // Gunakan GPT-4-turbo untuk streaming
        system: systemPrompt, // System prompt yang sudah dibuat
        messages, // Array messages dari request
      })
      
      // Return streaming response sebagai text stream
      return result.toTextStreamResponse()
    } catch (err: any) {
      // Log error dan return error response
      console.error("OpenAI stream error:", err?.message || err)
      return new Response(JSON.stringify({ error: "LLM streaming failed", details: String(err?.message || err) }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    }
  } catch (error) {
    // Catch-all error handler untuk error yang tidak terduga
    console.error("Chat API error:", error)
    return new Response(JSON.stringify({ error: "Failed to process your request. Please try again." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
}
