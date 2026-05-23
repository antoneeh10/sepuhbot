import { makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion, downloadContentFromMessage } from '@whiskeysockets/baileys'
import qrcode from 'qrcode-terminal'
import { Sticker, StickerTypes } from 'wa-sticker-formatter'
import Jimp from 'jimp' 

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

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update
        if (qr) {
            console.log('\nWOI SCAN KALO KEBUKA LAGI BRE: 🗿')
            qrcode.generate(qr, { small: true })
        }
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode
            if (statusCode !== DisconnectReason.loggedOut) {
                setTimeout(() => { connectToWhatsApp() }, 5000)
            }
        } else if (connection === 'open') {
            console.log('MANTAP JAYA COK, SMEME FONT IMPACT + BRAT STRETCH READY! 🔥')
        }
    })

    sock.ev.on('messages.upsert', async (event) => {
        for (const m of event.messages) {
            if (!m.message) continue
            
            // LOCK TARGET: Cuma bales chat dari diri sendiri
            if (!m.key.fromMe) continue 

            const type = Object.keys(m.message)[0]
            const messageText = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || ''
            const command = messageText.split(' ')[0].toLowerCase()
            const args = messageText.split(' ').slice(1).join(' ')
            
            // test ping
            if (command === 'p' || command === 'ping') {
                await sock.sendMessage(m.key.remoteJid, { text: 'pong! ngerespon aman jaya bre 🗿' })
            }

            // ==========================================
            // 1. FITUR AUTO STIKER & MEME STIKER (.smeme) - FONT IMPACT MEME GEN ORIGINAL
            // ==========================================
            const isQuotedImage = type === 'extendedTextMessage' && m.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage
            const isDirectImage = type === 'imageMessage'
            const isStickerCmd = command === '.stiker' || command === '.sticker' || command === '.smeme'

            if (isStickerCmd || (isDirectImage && !messageText)) {
                try {
                    let imageMessage = null
                    if (isDirectImage) {
                        imageMessage = m.message.imageMessage
                    } else if (isQuotedImage) {
                        imageMessage = m.message.extendedTextMessage.contextInfo.quotedMessage.imageMessage
                    }

                    if (!imageMessage) {
                        return await sock.sendMessage(m.key.remoteJid, { text: 'fotonya mana cok? kirim foto pake caption atau reply fotonya bre! 😭' })
                    }

                    await sock.sendMessage(m.key.remoteJid, { text: 'bentar bre, stiker lagi di-render... 😭' })
                    
                    const stream = await downloadContentFromMessage(imageMessage, 'image')
                    let buffer = Buffer.from([])
                    for await (const chunk of stream) { buffer = Buffer.concat([buffer, chunk]) }

                    if (command === '.smeme') {
                        if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'kasih teks buat memenya woi! contoh: .smeme lu|badut' })
                        const [top, bottom] = args.split('|')
                        
                        // Formatting teks khusus buat memegen biar ga eror tanda tanya dll
                        const topText = top ? encodeURIComponent(top.trim().replace(/\s+/g, '_')) : '_'
                        const bottomText = bottom ? encodeURIComponent(bottom.trim().replace(/\s+/g, '_')) : '_'
                        
                        // Upload ke ImgBB pake format body biner data asli lu bre
                        const formData = new FormData()
                        const base64Img = buffer.toString('base64')
                        formData.append('image', base64Img)

                        const uploadImg = await fetch('https://api.imgbb.com/1/upload?key=d0cdb267fc3579d5790a468e3f0b8929', {
                            method: 'POST',
                            body: formData
                        })
                        const resJson = await uploadImg.json()
                        
                        if (!resJson || !resJson.data || !resJson.data.url) {
                            throw new Error('gagal dapet respon link dari server imgbb bre')
                        }
                        
                        const imgUrl = resJson.data.url

                        // Pake API alternatif yang jalurnya lebih luas buat bypass eror 415 memegen tadi bre!
                        // font tetep tebel impact hitam putih estetik meme!
                        buffer = `https://api.memegen.link/images/custom/${topText}/${bottomText}.png?background=${imgUrl}`
                        
                        // Cek jalur darurat, kalo memegen ngambek lagi, otomatis dilempar ke api backup biar ga crash
                        const testResponse = await fetch(buffer)
                        if (testResponse.status === 415 || testResponse.status === 403) {
                            console.log('memegen ngambek 415, alihkan ke api backup text impact premium... 🔥')
                            buffer = `https://api.lolhuman.xyz/api/memegen?apikey=freekey&texttop=${topText}&textbottom=${bottomText}&img=${imgUrl}`
                        }
                    }

                    const sticker = new Sticker(buffer, {
                        pack: 'Bot Meme Gen Fix',
                        author: 'Sepuh Dev',
                        type: StickerTypes.FULL,
                        quality: 60
                    })
                    const stickerBuffer = await sticker.toBuffer()
                    await sock.sendMessage(m.key.remoteJid, { sticker: stickerBuffer })
                } catch (e) {
                    console.log(e)
                    await sock.sendMessage(m.key.remoteJid, { text: `gagal ngerender stiker: ${e.message || e} 🥲` })
                }
            }

            // ==========================================
            // 2. FITUR BRAT STIKER (VERSI ASLI REAL STRETCH VERTICAL)
            // ==========================================
            if (command === '.brat') {
                if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'teksnya mana cok? contoh: .brat tulus' })
                await sock.sendMessage(m.key.remoteJid, { text: 'otw render brat full frame... 😭' })

                try {
                    const font = await Jimp.loadFont(Jimp.FONT_SANS_64_BLACK)
                    const canvas = new Jimp(512, 512, 0xFFFFFFFF)

                    const paddingX = 25
                    const paddingY = 15 

                    canvas.print(font, paddingX, paddingY, {
                        text: args,
                        alignmentX: Jimp.HORIZONTAL_ALIGN_LEFT,
                        alignmentY: Jimp.VERTICAL_ALIGN_TOP
                    }, canvas.bitmap.width - (paddingX * 2))

                    canvas.resize(canvas.bitmap.width, 700, Jimp.RESIZE_BEZIER)
                    canvas.crop(0, (canvas.bitmap.height - 512) / 2, 512, 512)
                    canvas.blur(1)

                    const bratBuffer = await canvas.getBufferAsync(Jimp.MIME_PNG)

                    const sticker = new Sticker(bratBuffer, {
                        pack: 'Brat Full Frame Stretch',
                        author: 'Sepuh Dev',
                        type: StickerTypes.FULL,
                        quality: 90
                    })
                    const stickerBuffer = await sticker.toBuffer()
                    await sock.sendMessage(m.key.remoteJid, { sticker: stickerBuffer })
                } catch (err) {
                    console.log(err)
                    await sock.sendMessage(m.key.remoteJid, { text: 'gagal render gambar jimp brat bre 🥲' })
                }
            }

            // ==========================================
            // 3. FITUR DOWNLOAD TIKTOK
            // ==========================================
            if (command === '.tt' || command === '.tiktok') {
                if (!args) return await sock.sendMessage(m.key.remoteJid, { text: 'link tiktoknya mana bre? 😭' })
                await sock.sendMessage(m.key.remoteJid, { text: 'otw download video tiktok, sabar cok... 🗿' })

                try {
                    const response = await fetch('https://www.tikwm.com/api/', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: new URLSearchParams({ url: args })
                    })
                    const resJson = await response.json()
                    const data = resJson.data

                    if (data && data.play) {
                        await sock.sendMessage(m.key.remoteJid, { 
                            video: { url: data.play }, 
                            caption: `*TIKTOK DOWNLOADER SUKSES* 😭\n\n👤 *Author:* ${data.author.nickname}\n📝 *Title:* ${data.title}`
                        })
                    } else {
                        await sock.sendMessage(m.key.remoteJid, { text: 'gagal nyari videonya bre, link-nya valid kagak? 😭' })
                    }
                } catch (err) {
                    console.log(err)
                    await sock.sendMessage(m.key.remoteJid, { text: 'eror pas nyoba download ke tikwm server cok!' })
                }
            }
        }
    })

    sock.ev.on('creds.update', saveCreds)
}

connectToWhatsApp()