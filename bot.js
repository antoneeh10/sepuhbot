import { makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion, downloadContentFromMessage } from '@whiskeysockets/baileys'
import qrcodeTerminal from 'qrcode-terminal'
import { Sticker, StickerTypes } from 'wa-sticker-formatter'
import Jimp from 'jimp' 
import QRCode from 'qrcode'
import api from 'api'
import fs from 'fs'
import axios from 'axios'
import * as cheerio from 'cheerio'
import instagramGetUrl from 'instagram-url-direct'
import readline from 'readline' // buat nanya opsi di terminal gres!

const removebgClient = api('@removebg/v1.0#m7q5g3t2m2l')

// ==========================================
// CONFIGURATION API KEYS (ISI DISINI COK! 🔥)
// ==========================================
const REMOVE_BG_API_KEY = 'API_KEY_REMOVEBG_LU_DISINI' // Ganti pake API Key removebg lu gres!
const GEMINI_API_KEY = 'AIzaSyC1TaNsFGwEGbEnI7XElM_Ltmz2rYO-aAs'     // Tempel API Key gemini asli lu disini bre!

const startTime = Date.now()
let aiSessionActive = false // State monitoring buat /aistart dan /aiend gres!

// helper readline buat interaksi menu terminal wak
const question = (text) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    return new Promise((resolve) => rl.question(text, (answer) => { rl.close(); resolve(answer) }))
}

async function connectToWhatsApp() {
    const { version } = await fetchLatestBaileysVersion()
    const { state, saveCreds } = await useMultiFileAuthState('session_qr_stiker')
    
    console.log('mencoba ngebuka koneksi aman ke server wa...')
    const sock = makeWASocket({
        auth: state,
        version: version,
        browser: ['Ubuntu', 'Chrome', '20.0.04'],
        defaultQueryTimeoutMs: undefined,
        syncFullHistory: false
    })

    // ==========================================
    // HYBRID DUAL OPSI LOGIN: QR CODE ATAU PAIRING CODE 🗿🤙
    // ==========================================
    if (!sock.authState.creds.registered) {
        console.log('\n==============================================')
        console.log('🔥 METODE LOGIN BOT WA - SEPUH DEV 2026 🔥')
        console.log('1. Pake QR Code (Buka laptop lu nyet 😭)')
        console.log('2. Pake Pairing Code (Kaum rebahan hp satu 🗿)')
        console.log('==============================================\n')
        
        const opsi = await question('pilih metode login (ketik 1 ato 2) bre: ')
        
        if (opsi.trim() === '2') {
            const nomorBot = await question('\nmasukin nomor wa bot lu (contoh: 628123456789): ')
            const cleanNomor = nomorBot.replace(/[^0-9]/g, '')
            
            setTimeout(async () => {
                try {
                    let code = await sock.requestPairingCode(cleanNomor)
                    code = code?.match(/.{1,4}/g)?.join('-') || code
                    console.log(`\n==============================================`)
                    console.log(`🔥 NIH KODE PAIRING LU NYET, COPAS KE WA HP LU: ${code}`)
                    console.log(`==============================================\n`)
                } catch (err) {
                    console.log('gagal minta kode pairing bre, coba restart:', err)
                }
            }, 3000)
        } else {
            console.log('\n[!] mode QR code aktif, meluncur gres... 🗿')
        }
    }

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update
        
        // Cuma munculin QR kalo user ga milih pairing code gres
        if (qr && !sock.authState.creds.registered) {
            console.log('\nWOI SCAN KALO KEBUKA LAGI BRE: 🗿')
            qrcodeTerminal.generate(qr, { small: true })
        }
        
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode
            if (statusCode !== DisconnectReason.loggedOut) {
                setTimeout(() => { connectToWhatsApp() }, 5000)
            }
        } else if (connection === 'open') {
            console.log('MANTAP JAYA COK, BOT DENGAN SISTEM INTEGRASI /AISTART READY! 🔥')
        }
    })

    // ==========================================
    // FITUR REVOLUSI: ANTI SIDER / TUKANG NYIMAK
    // ==========================================
    sock.ev.on('message-receipt.update', async (receipts) => {
        if (!receipts || !Array.isArray(receipts)) return

        for (const receipt of receipts) {
            if (!receipt?.key?.remoteJid || !receipt.key.remoteJid.endsWith('@g.us')) continue
            if (!receipt.receipts || !Array.isArray(receipt.receipts) || receipt.receipts.length === 0) continue
            
            const jidSider = receipt.receipts[0]?.userJid
            if (!jidSider) continue

            const userBot = sock.user.id.split(':')[0] + '@s.whatsapp.net'
            if (jidSider === userBot) continue

            const kataSindiran = [
                `woi @${jidSider.split('@')[0]} terciduk lu cuma nyimak doang, ketik kek minimal p gitu biar kaga sider amat cok 😭🗿`,
                `eh ada hantu grup @${jidSider.split('@')[0]} aktif nih, nongol lu bre jangan jadi sider mulu elah 🥲`,
                `baca doang chatnya @${jidSider.split('@')[0]}? ngetik kagak sider iya wkwkwk absurd lu cok 😭`,
                `terdeteksi sider premium: @${jidSider.split('@')[0]} bilek cuma numpang lewat doang kagak asik lu wak 🗿`
            ]
            const teksRandom = kataSindiran[Math.floor(Math.random() * kataSindiran.length)]

            try {
                await sock.sendMessage(receipt.key.remoteJid, { text: teksRandom, mentions: [jidSider] })
            } catch (err) {
                console.log('gagal ngirim sindiran anti sider:', err)
            }
        }
    })

    sock.ev.removeAllListeners('messages.upsert')

    sock.ev.on('messages.upsert', async (event) => {
        if (!event.messages || event.messages.length === 0) return
        const m = event.messages[0] 
        if (!m.message) return
        if (!m.key.fromMe) return 

        const type = Object.keys(m.message)[0]
        const messageText = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || ''
        const command = messageText.split(' ')[0].toLowerCase()
        const args = messageText.split(' ').slice(1).join(' ')
        
        if (command === 'p' || command === 'ping') {
            return await sock.sendMessage(m.key.remoteJid, { text: 'pong! ngerespon aman jaya bre 🗿' })
        }

        // ==========================================
        // MENU LIST PREMIUM STYLE (REAL TIME) 😭🔥
        // ==========================================
        if (command === '.menu' || command === '.help') {
            const totalSeconds = Math.floor((Date.now() - startTime) / 1000)
            const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0')
            const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0')
            const seconds = String(totalSeconds % 60).padStart(2, '0')
            const uptimeString = `${hours}:${minutes}:${seconds}`

            const dateObj = new Date()
            const localeDate = dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            const localeTime = dateObj.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/\./g, ':')

            const menuText = `◦ *Library:* Baileys V ${version}

  ◦ Uptime : ${uptimeString}
  ◦ Tanggal : ${localeDate}
  ◦ Waktu : ${localeTime}
  ◦ Prefix Used : *[ . ]* atau *[ / ]*

  ◦ *MAIN MENU*
  ◦ .menu
  ◦ .ping / p
  ◦ .stiker (reply foto)
  ◦ .brat <teks>
  ◦ .smeme <atas|bawah>

  ◦ *📥 SCRAPER DOWNLOADER (HARDENED ANTI-LOG)*
  ◦ .tiktok / .tikdl <link> (Murni Scrape)
  ◦ .instagram / .ig <link> (Direct Stream No Web)

  ◦ *🛠️ TOOLS MENU (INTEGRATED ENGINE)*
  ◦ /aistart (Nyalain Engine Web AI)
  ◦ /aiend (Matiin Engine Web AI)
  ◦ .qr / .qrcode <teks>
  ◦ .kalkulator <soal>
  ◦ .removebg / .nobg (reply foto)

  ◦ *System Inject:* Anti-Sider Grup [ACTIVE]
  
_© 2026 sepuh dev - running nonstop cloud_`

            return await sock.sendMessage(m.key.remoteJid, { text: menuText })
        }

        // ==========================================
        // BRYTHON ENGINE TOOLS: /AISTART & /AIEND 🔥
        // ==========================================
        if (command === '/aistart') {
            aiSessionActive = true
            return await sock.sendMessage(m.key.remoteJid, { 
                text: `*SYSTEM INTEGRATION INJECTED* 😭🔥\n\nstatus: *online*\nengine: *gemini-3.1-flash-lite server script*\nbilek: halo bre, gua udah standby! tanya apa aja bebas pake huruf kecil gres! 🗿` 
            })
        }

        if (command === '/aiend') {
            aiSessionActive = false
            return await sock.sendMessage(m.key.remoteJid, { 
                text: `*SYSTEM INTEGRATION SUSPENDED* 🙃\n\nstatus: *offline*\nengine: *all_sessions storage locked*\npesan: obrolan berhasil ditutup gres! 🥲` 
            })
        }

        // ==========================================
        // FEATURE MURNI SCRAPING: TIKTOK DOWNLOADER (SSSTIK SCRAPER) 🔥
        // ==========================================
        if (command === '.tt' || command === '.tiktok' || command === '.tikdl') {
            if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'link-nya mana cok? 😭' })
            await sock.sendMessage(m.key.remoteJid, { text: 'otw scrape html ssstik, sabar bre... 😭' })
            try {
                const base = await axios.post('https://ssstik.io/abc?url=dl', new URLSearchParams({
                    id: args,
                    locale: 'en',
                    tt: 'TS95M20=' 
                }), {
                    headers: {
                        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Safari/537.36'
                    }
                })
                
                const $ = cheerio.load(base.data)
                const videoUrl = $('.download_link').attr('href')
                const captionText = $('.maintext').text() || '*TIKTOK SCRAPE SUCCESS* 😭🔥'

                if (videoUrl) {
                    return await sock.sendMessage(m.key.remoteJid, { video: { url: videoUrl }, caption: captionText })
                } else { throw new Error() }
            } catch (e) { 
                console.log(e)
                return await sock.sendMessage(m.key.remoteJid, { text: 'gagal scrape tiktok, html web target berubah cok! 🥲' }) 
            }
        }

        // ==========================================
        // FEATURE: INSTAGRAM DOWNLOADER ULTRA REFIX (ANTI EAI_AGAIN) 🔥
        // ==========================================
        if (command === '.instagram' || command === '.ig') {
            if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'kasih link instagram-nya cok! 😭' })
            await sock.sendMessage(m.key.remoteJid, { text: 'otw comot media via direct stream injector... 🗿' })
            try {
                const results = await instagramGetUrl(args)
                if (results && results.url_list && results.url_list.length > 0) {
                    const mediaUrl = results.url_list[0]
                    if (mediaUrl.includes('.mp4') || mediaUrl.includes('video') || mediaUrl.includes('&dl=1')) {
                        return await sock.sendMessage(m.key.remoteJid, { video: { url: mediaUrl }, caption: '*IG ULTRA SCRAPER VIDEO SUKSES* 😭🔥' })
                    } else {
                        return await sock.sendMessage(m.key.remoteJid, { image: { url: mediaUrl }, caption: '*IG ULTRA SCRAPER IMAGE SUKSES* 😭🔥' })
                    }
                } else { throw new Error('direct extraction empty') }
            } catch (e) { 
                console.log('scrapper direct gagal, nyoba trik cadangan rest api... 🥲')
                try {
                    const backupRes = await axios.get(`https://api.sandipbbaruah.com/insta-downloader?url=${encodeURIComponent(args)}`)
                    if (backupRes.data && backupRes.data.media && backupRes.data.media.length > 0) {
                        const mediaUrl = backupRes.data.media[0].url
                        if (backupRes.data.media[0].type === 'video') {
                            return await sock.sendMessage(m.key.remoteJid, { video: { url: mediaUrl }, caption: '*IG BACKUP API VIDEO SUKSES* 😭🤙' })
                        } else {
                            return await sock.sendMessage(m.key.remoteJid, { image: { url: mediaUrl }, caption: '*IG BACKUP API IMAGE SUKSES* 😭🤙' })
                        }
                    } else { throw new Error() }
                } catch (err) {
                    return await sock.sendMessage(m.key.remoteJid, { text: 'gagal total cok, dns codespace lu beneran lagi ampas/runtuh hari ini! 🥲' })
                }
            }
        }

        // ==========================================
        // TOOLS MENU (.qr, .kalkulator, .removebg)
        // ==========================================
        if (command === '.qr' || command === '.qrcode') {
            if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'teksnya mana cok?' })
            try {
                const qrBuffer = await QRCode.toBuffer(args, { type: 'png', width: 512 })
                return await sock.sendMessage(m.key.remoteJid, { image: qrBuffer, caption: `*QR CODE SUCCESS* 😭🔥\n\n📝 *Text:* ${args}` })
            } catch { return await sock.sendMessage(m.key.remoteJid, { text: 'gagal generate qrcode bre 🥲' }) }
        }

        if (command === '.kalkulator' || command === '.hitung') {
            if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'soalnya mana cok?' })
            try {
                const sanitizeInput = args.replace(/[^0-9+\-*/().]/g, '')
                const result = new Function(`return ${sanitizeInput}`)()
                return await sock.sendMessage(m.key.remoteJid, { text: `*⚡ KALKULATOR SEPUH ⚡*\n\n📝 *Soal:* ${args}\n✅ *Hasil:* *${result}*\n\n_© sepuh bot_` })
            } catch { return await sock.sendMessage(m.key.remoteJid, { text: 'gagal hitung, format lu salah cok! 🥲' }) }
        }

        if (command === '.removebg' || command === '.nobg') {
            if (REMOVE_BG_API_KEY === 'API_KEY_REMOVEBG_LU_DISINI') return await sock.sendMessage(m.key.remoteJid, { text: 'woi API Key Removebg belum lu pasang! 😭' })
            const isQuotedImage = type === 'extendedTextMessage' && m.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage
            const isDirectImage = type === 'imageMessage'
            let imageMessage = isDirectImage ? m.message.imageMessage : (isQuotedImage ? m.message.extendedTextMessage.contextInfo.quotedMessage.imageMessage : null)
            if (!imageMessage) return await sock.sendMessage(m.key.remoteJid, { text: 'reply fotonya mana cok? 😭' })
            await sock.sendMessage(m.key.remoteJid, { text: 'otw remove bg... 🔥' })
            try {
                const stream = await downloadContentFromMessage(imageMessage, 'image')
                let buffer = Buffer.from([])
                for await (const chunk of stream) { buffer = Buffer.concat([buffer, chunk]) }
                removebgClient.auth(REMOVE_BG_API_KEY)
                const result = await removebgClient.postRemovebg({ image_file_b64: buffer.toString('base64'), size: 'auto' })
                return await sock.sendMessage(m.key.remoteJid, { image: result.data, caption: `*REMOVE BACKGROUND SUKSES* 😭🔥` })
            } catch { return await sock.sendMessage(m.key.remoteJid, { text: 'gagal remove background api limit bre! 🥲' }) }
        }

        // ==========================================
        // STIKER MURNI & MEME STIKER (.smeme)
        // ==========================================
        const isQuotedImage = type === 'extendedTextMessage' && m.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage
        const isDirectImage = type === 'imageMessage'
        const isStickerCmd = command === '.stiker' || command === '.sticker' || command === '.smeme'

        if (isStickerCmd || (isDirectImage && !messageText)) {
            try {
                let imageMessage = isDirectImage ? m.message.imageMessage : m.message.extendedTextMessage.contextInfo.quotedMessage.imageMessage
                await sock.sendMessage(m.key.remoteJid, { text: 'bentar bre, stiker lagi di-render... 😭' })
                const stream = await downloadContentFromMessage(imageMessage, 'image')
                let buffer = Buffer.from([])
                for await (const chunk of stream) { buffer = Buffer.concat([buffer, chunk]) }

                if (command === '.smeme') {
                    if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'kasih teks atas|bawah cok!' })
                    const [top, bottom] = args.split('|')
                    const topText = top ? encodeURIComponent(top.trim().replace(/\s+/g, '_')) : '_'
                    const bottomText = bottom ? encodeURIComponent(bottom.trim().replace(/\s+/g, '_')) : '_'
                    
                    const formData = new FormData()
                    formData.append('image', buffer.toString('base64'))
                    const uploadImg = await fetch('https://api.imgbb.com/1/upload?key=d0cdb267fc3579d5790a468e3f0b8929', { method: 'POST', body: formData })
                    const resJson = await uploadImg.json()
                    buffer = `https://api.memegen.link/images/custom/${topText}/${bottomText}.png?background=${resJson.data.url}`
                }

                const sticker = new Sticker(buffer, { pack: 'Bot Gen Fix', author: 'Sepuh Dev', type: StickerTypes.FULL, quality: 60 })
                return await sock.sendMessage(m.key.remoteJid, { sticker: await sticker.toBuffer() })
            } catch { return await sock.sendMessage(m.key.remoteJid, { text: 'gagal render stiker cok 🥲' }) }
        }

        // ==========================================
        // ENGINE SAKTI FINAL: BRAT STRETCH HORIZONTAL
        // ==========================================
        if (command === '.brat') {
            if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'teksnya mana cok? contoh: .brat tulus' })
            await sock.sendMessage(m.key.remoteJid, { text: 'otw render brat full mekar proporsional... 😭' })

            try {
                const cleanText = args.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E6}-\u{1F1FF}]/gu, '').trim()
                const font = await Jimp.loadFont(Jimp.FONT_SANS_64_BLACK) 

                const textHeightEstimate = Jimp.measureTextHeight(font, cleanText || args, 492)
                const canvasHeight = Math.max(240, textHeightEstimate + 110) 

                const tempCanvas = new Jimp(512, canvasHeight, 0xFFFFFFFF)
                tempCanvas.print(font, 10, 10, { 
                    text: cleanText || args, 
                    alignmentX: Jimp.HORIZONTAL_ALIGN_LEFT, 
                    alignmentY: Jimp.VERTICAL_ALIGN_TOP 
                }, tempCanvas.bitmap.width - 20) 

                const localEmojiPath = './emoji_hmm.png'
                if (fs.existsSync(localEmojiPath)) {
                    const localEmojiImg = await Jimp.read(localEmojiPath)
                    localEmojiImg.resize(70, 70) 
                    const emojiY = textHeightEstimate + 20
                    tempCanvas.composite(localEmojiImg, 20, Math.min(emojiY, canvasHeight - 80))
                }

                tempCanvas.resize(512, 512, Jimp.RESIZE_BEZIER)
                tempCanvas.blur(1)

                const bratBuffer = await tempCanvas.getBufferAsync(Jimp.MIME_PNG)
                const sticker = new Sticker(bratBuffer, {
                    pack: 'Brat Stretch Smooth Dynamic',
                    author: 'Sepuh Dev',
                    type: StickerTypes.FULL,
                    quality: 90
                })
                return await sock.sendMessage(m.key.remoteJid, { sticker: await sticker.toBuffer() })
            } catch (err) {
                console.log(err)
                return await sock.sendMessage(m.key.remoteJid, { text: 'gagal render brat kustom hmm premium, library jimp eror bre 🥲' })
            }
        }

        // ==========================================
        // ENGINE LIVE AI CHAT INJECTOR (GEMINI COK!) 🚀
        // ==========================================
        if (aiSessionActive && !command.startsWith('.')) {
            if (GEMINI_API_KEY === 'API_KEY_GEMINI_LU_DISINI') {
                return await sock.sendMessage(m.key.remoteJid, { text: 'woi API KEY GEMINI belum lu pasang di atas script jancok! 😭' })
            }
            
            try {
                const promptUser = messageText
                const urlGemini = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${GEMINI_API_KEY}`
                
                const response = await axios.post(urlGemini, {
                    contents: [{ role: 'user', parts: [{ text: promptUser }] }],
                    systemInstruction: {
                        parts: [{
                            text: `lu adalah asisten AI pribadi berwujud gen z tiktok Indonesia asli yang absurd dan super santai. Aturan wajib dan mutlak:
1. dilarang keras menyuruh user kirim gambar. jawab aja langsung.
2. wajib menggunakan huruf kecil semua tanpa ada huruf kapital sedikit pun, kecuali pas kaget (kapital semua hanya pas kaget).
3. pake bahasa gaul internet abis: gak, nambahin, lu, gua, ngakak, cok, coy, bre, woi, wak, bilek, p.
4. aturan emoji: 🗿 buat datar/netral, 😭 buat lucu/bingung (jangan pake 😂), 🙂/🙃/🥲 buat sedih/ngenes.
5. kalau pr/soal beri jawaban super pendek ringkas. kalau obrolan biasa beri respon panjang seru layaknya sahabat dekat.`
                        }]
                    }
                }, { headers: { 'Content-Type': 'application/json' } })

                const hasilBalesan = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || 'aduh blank otaknya bre, coba lagi... 😭'
                return await sock.sendMessage(m.key.remoteJid, { text: hasilBalesan })
            } catch (err) {
                console.log(err)
                return await sock.sendMessage(m.key.remoteJid, { text: 'gagal nembak api gemini, koneksi codespace lu rontok ato key-nya zonk bre! 🥲' })
            }
        }
    })

    sock.ev.on('creds.update', saveCreds)
}

connectToWhatsApp()
