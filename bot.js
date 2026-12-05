import { makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion, downloadContentFromMessage, Browsers, prepareWAMessageMedia, generateWAMessageFromContent, proto } from '@whiskeysockets/baileys'
import qrcodeTerminal from 'qrcode-terminal'
import Jimp from 'jimp'
import QRCode from 'qrcode'
import fs from 'fs'
import os from 'os'
import path from 'path'
import http from 'http'
import axios from 'axios'
import readline from 'readline'
import ffmpeg from 'fluent-ffmpeg'
import ffmpegStatic from 'ffmpeg-static'
import webp from 'node-webpmux'
import { fileURLToPath } from 'url'

// ==========================================
// MULTIPLATFORM FFMPEG & PATH RESOLVER (WINDOWS / LINUX / MACOS) 🔥
// ==========================================
const resolvedFfmpegPath = typeof ffmpegStatic === 'string' ? ffmpegStatic : ffmpegStatic?.default
if (resolvedFfmpegPath && fs.existsSync(resolvedFfmpegPath)) {
    ffmpeg.setFfmpegPath(resolvedFfmpegPath)
    console.log(`[FFmpeg] Binary aktif: ${resolvedFfmpegPath}`)
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DASHBOARD_PORT = 3007
const CONFIG_FILE = path.join(__dirname, 'bot_config.json')
const DASHBOARD_HTML_FILE = path.join(__dirname, 'dashboard.html')
const SESSION_DIR = path.join(__dirname, 'session_qr_stiker')
const TEMP_DIR = os.tmpdir()
const DOWNLOADER_BASE_URL = 'https://apis-tkzrv.takeserver.web.id/api'

const defaultConfig = {
    packName: 'sound sticker',
    authorName: 'yanz',
    aiSessionActive: false,
    antiSider: true,
    geminiApiKey: '-aAs',
    removeBgApiKey: 'API_KEY_REMOVEBG_LU_DISINI'
}

function loadConfig() {
    try {
        if (fs.existsSync(CONFIG_FILE)) {
            const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'))
            return { ...defaultConfig, ...raw }
        }
    } catch {}
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(defaultConfig, null, 2))
    return { ...defaultConfig }
}

let botConfig = loadConfig()
function saveConfig(nextPartial = {}) {
    botConfig = { ...botConfig, ...nextPartial }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(botConfig, null, 2))
}

const startTime = Date.now()
let isConnected = false
let botNumber = '-'
let processedMessages = 0
const activityLogs = []
const botSentMessageIds = new Set()

function pushLog(msg) {
    const timeStr = new Date().toLocaleTimeString('id-ID', { hour12: false })
    const line = `[${timeStr}] ${msg}`
    activityLogs.push(line)
    if (activityLogs.length > 80) activityLogs.shift()
    console.log(line)
}

function formatUptime() {
    const totalSeconds = Math.floor((Date.now() - startTime) / 1000)
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0')
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0')
    const seconds = String(totalSeconds % 60).padStart(2, '0')
    return `${hours}:${minutes}:${seconds}`
}

async function sendTrackedMessage(sock, jid, content, options = {}) {
    const sent = await sock.sendMessage(jid, content, options)
    if (sent?.key?.id) {
        botSentMessageIds.add(sent.key.id)
        setTimeout(() => botSentMessageIds.delete(sent.key.id), 30000)
    }
    return sent
}

async function editTrackedMessage(sock, jid, messageKey, newText) {
    try {
        await sock.sendMessage(jid, { text: newText, edit: messageKey })
    } catch (err) {
        pushLog(`[edit msg warning] ${err.message}`)
    }
}

async function reactMsg(sock, m, emoji) {
    try {
        await sock.sendMessage(m.key.remoteJid, {
            react: { text: emoji, key: m.key }
        })
    } catch {}
}

let dashboardServer = null
function startDashboardServer() {
    if (dashboardServer) return
    dashboardServer = http.createServer((req, res) => {
        const urlPath = (req.url || '/').split('?')[0]

        if (req.method === 'GET' && (urlPath === '/' || urlPath === '/dashboard')) {
            if (fs.existsSync(DASHBOARD_HTML_FILE)) {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
                return fs.createReadStream(DASHBOARD_HTML_FILE).pipe(res)
            }
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            return res.end('dashboard.html tidak ditemukan di folder bot.')
        }

        if (req.method === 'GET' && urlPath === '/api/state') {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
            return res.end(JSON.stringify({
                connected: isConnected,
                botNumber,
                platform: `${os.platform()} (${os.arch()})`,
                uptime: formatUptime(),
                processedMessages,
                config: botConfig,
                logs: activityLogs
            }))
        }

        if (req.method === 'POST' && urlPath === '/api/config') {
            let body = ''
            req.on('data', chunk => { body += chunk.toString() })
            req.on('end', () => {
                try {
                    const parsed = JSON.parse(body || '{}')
                    saveConfig({
                        packName: typeof parsed.packName === 'string' && parsed.packName.trim() ? parsed.packName.trim() : botConfig.packName,
                        authorName: typeof parsed.authorName === 'string' && parsed.authorName.trim() ? parsed.authorName.trim() : botConfig.authorName,
                        aiSessionActive: typeof parsed.aiSessionActive === 'boolean' ? parsed.aiSessionActive : botConfig.aiSessionActive,
                        antiSider: typeof parsed.antiSider === 'boolean' ? parsed.antiSider : botConfig.antiSider,
                        geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey.trim() : botConfig.geminiApiKey,
                        removeBgApiKey: typeof parsed.removeBgApiKey === 'string' ? parsed.removeBgApiKey.trim() : botConfig.removeBgApiKey
                    })
                    pushLog(`Dashboard update config -> pack: "${botConfig.packName}", author: "${botConfig.authorName}"`)
                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
                    res.end(JSON.stringify({ ok: true, config: botConfig }))
                } catch {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
                    res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }))
                }
            })
            return
        }

        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not found')
    })

    dashboardServer.listen(DASHBOARD_PORT, '0.0.0.0', () => {
        pushLog(`Dashboard aktif di http://localhost:${DASHBOARD_PORT} [${os.platform()}]`)
    })
}

const question = (text) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    return new Promise((resolve) => rl.question(text, (answer) => { rl.close(); resolve(answer) }))
}

// ==========================================
// HELPER SPEEDTEST JARINGAN PERANGKAT PENGGUNA 🔥
// ==========================================
async function runDeviceSpeedtest() {
    let ispInfo = 'Tidak diketahui'
    let ipMasked = '-'
    try {
        const meta = await axios.get('https://ipwho.is/', { timeout: 6000 })
        if (meta.data?.success) {
            ispInfo = `${meta.data.connection?.isp || meta.data.org || 'ISP'} (${meta.data.city || 'ID'})`
            const ipParts = String(meta.data.ip || '').split('.')
            ipMasked = ipParts.length === 4 ? `${ipParts[0]}.${ipParts[1]}.xxx.xxx` : (meta.data.ip || '-')
        }
    } catch {}

    const pings = []
    for (let i = 0; i < 3; i++) {
        const t0 = performance.now()
        await axios.get('https://speed.cloudflare.com/__down?bytes=0', { timeout: 8000 })
        const t1 = performance.now()
        pings.push(t1 - t0)
    }
    const avgPing = pings.reduce((a, b) => a + b, 0) / pings.length
    const jitter = Math.max(...pings) - Math.min(...pings)

    const dlBytes = 10 * 1024 * 1024
    const dlStart = performance.now()
    const dlRes = await axios.get(`https://speed.cloudflare.com/__down?bytes=${dlBytes}`, {
        responseType: 'arraybuffer',
        timeout: 25000
    })
    const dlDurationSec = (performance.now() - dlStart) / 1000
    const actualDlBytes = dlRes.data?.byteLength || dlBytes
    const dlMbps = ((actualDlBytes * 8) / dlDurationSec) / 1_000_000

    const ulBytes = 3 * 1024 * 1024
    const dummyPayload = Buffer.alloc(ulBytes, 0x61)
    const ulStart = performance.now()
    await axios.post('https://speed.cloudflare.com/__up', dummyPayload, {
        headers: { 'Content-Type': 'application/octet-stream' },
        maxBodyLength: Infinity,
        timeout: 25000
    })
    const ulDurationSec = (performance.now() - ulStart) / 1000
    const ulMbps = ((ulBytes * 8) / ulDurationSec) / 1_000_000

    return {
        isp: ispInfo,
        ip: ipMasked,
        pingMs: avgPing.toFixed(1),
        jitterMs: jitter.toFixed(1),
        downloadMbps: dlMbps.toFixed(2),
        uploadMbps: ulMbps.toFixed(2)
    }
}

// ==========================================
// HELPER STIKER STATIS & BERGERAK DIET KETAT (< 500KB) 🔥
// ==========================================
async function createWebpSticker(inputBufferOrUrl, packname = botConfig.packName, author = botConfig.authorName, isVideo = false) {
    const id = Date.now() + '_' + Math.floor(Math.random() * 10000)
    const extIn = isVideo ? 'mp4' : 'png'
    const tmpIn = path.join(TEMP_DIR, `wa_in_${id}.${extIn}`)
    const tmpOut = path.join(TEMP_DIR, `wa_out_${id}.webp`)

    let mediaBuffer = inputBufferOrUrl
    if (typeof inputBufferOrUrl === 'string' && inputBufferOrUrl.startsWith('http')) {
        const res = await axios.get(inputBufferOrUrl, { responseType: 'arraybuffer' })
        mediaBuffer = Buffer.from(res.data)
    }

    fs.writeFileSync(tmpIn, mediaBuffer)

    try {
        await new Promise((resolve, reject) => {
            const cmd = ffmpeg(tmpIn)
            if (isVideo) {
                cmd.outputOptions([
                    '-vcodec', 'libwebp',
                    '-vf', 'fps=10,scale=320:320:force_original_aspect_ratio=decrease,format=rgba,pad=320:320:(ow-iw)/2:(oh-ih)/2:color=#00000000',
                    '-loop', '0',
                    '-ss', '00:00:00',
                    '-t', '00:00:04',
                    '-q:v', '45',
                    '-compression_level', '6',
                    '-preset', 'picture',
                    '-an'
                ])
            } else {
                cmd.outputOptions([
                    '-vcodec', 'libwebp',
                    '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
                    '-lossless', '0',
                    '-q:v', '75',
                    '-preset', 'default',
                    '-an'
                ])
            }

            cmd.toFormat('webp')
                .save(tmpOut)
                .on('end', resolve)
                .on('error', reject)
        })

        const img = new webp.Image()
        await img.load(tmpOut)
        const json = {
            'sticker-pack-id': 'com.takeserver.bot',
            'sticker-pack-name': packname,
            'sticker-pack-publisher': author,
            'emojis': ['🗿']
        }
        const exifAttr = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
        const jsonBuff = Buffer.from(JSON.stringify(json), 'utf-8')
        const exif = Buffer.concat([exifAttr, jsonBuff])
        exif.writeUIntLE(jsonBuff.length, 14, 4)
        img.exif = exif

        return await img.save(null)
    } finally {
        if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn)
        if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut)
    }
}

// ==========================================
// HELPER AUDIO OPUS 16KHZ (MAX 15 DETIK) & SOUND STICKER 🔥
// ==========================================
async function convertToOpusAudio(inputBufferOrUrl) {
    const id = Date.now() + '_' + Math.floor(Math.random() * 10000)
    const tmpIn = path.join(TEMP_DIR, `wa_aud_in_${id}`)
    const tmpOut = path.join(TEMP_DIR, `wa_aud_out_${id}.ogg`)

    let audBuffer = inputBufferOrUrl
    if (typeof inputBufferOrUrl === 'string' && inputBufferOrUrl.startsWith('http')) {
        const res = await axios.get(inputBufferOrUrl, { responseType: 'arraybuffer' })
        audBuffer = Buffer.from(res.data)
    }

    fs.writeFileSync(tmpIn, audBuffer)

    try {
        let durationSec = 5
        await new Promise((resolve, reject) => {
            ffmpeg(tmpIn)
                .outputOptions([
                    '-c:a', 'libopus',
                    '-b:a', '24k',
                    '-ar', '16000',
                    '-ac', '1',
                    '-t', '00:00:15',
                    '-vn'
                ])
                .toFormat('ogg')
                .on('codecData', (data) => {
                    if (data?.duration) {
                        const parts = data.duration.split(':')
                        if (parts.length === 3) {
                            const total = (+parts[0]) * 3600 + (+parts[1]) * 60 + parseFloat(parts[2])
                            if (!isNaN(total) && total > 0) {
                                durationSec = Math.min(15, Math.max(1, Math.round(total)))
                            }
                        }
                    }
                })
                .save(tmpOut)
                .on('end', resolve)
                .on('error', reject)
        })

        const finalAudio = fs.readFileSync(tmpOut)
        return { buffer: finalAudio, seconds: durationSec }
    } finally {
        if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn)
        if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut)
    }
}

async function sendHybridSoundSticker(sock, jid, stickerBuffer, opusData, isAnimated, quotedMsg) {
    const opusBuffer = Buffer.isBuffer(opusData) ? opusData : opusData.buffer
    const audioSeconds = opusData?.seconds || 5

    try {
        const stickerMedia = await prepareWAMessageMedia(
            { sticker: stickerBuffer },
            { upload: sock.waUploadToServer }
        )
        const audioMedia = await prepareWAMessageMedia(
            { audio: opusBuffer, mimetype: 'audio/ogg; codecs=opus', ptt: false },
            { upload: sock.waUploadToServer }
        )

        const audioObj = audioMedia.audioMessage
        if (audioObj) {
            audioObj.mimetype = 'audio/ogg; codecs=opus'
            audioObj.seconds = audioSeconds
            audioObj.ptt = false
        }

        const stickerMsgObj = stickerMedia.stickerMessage
        stickerMsgObj.isAnimated = isAnimated

        const waMsg = generateWAMessageFromContent(
            jid,
            proto.Message.fromObject({ stickerMessage: stickerMsgObj }),
            { quoted: quotedMsg }
        )

        const targetStickerRef = waMsg.message.stickerMessage
        const audioBytes = proto.Message.AudioMessage.encode(audioObj).finish()

        const origStickerEncode = proto.Message.StickerMessage.encode
        proto.Message.StickerMessage.encode = function (msg, writer) {
            const w = origStickerEncode.call(this, msg, writer)
            if (msg === targetStickerRef) {
                w.uint32(210).bytes(audioBytes)
            }
            return w
        }

        try {
            await sock.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id })
            botSentMessageIds.add(waMsg.key.id)
            setTimeout(() => botSentMessageIds.delete(waMsg.key.id), 30000)
        } finally {
            proto.Message.StickerMessage.encode = origStickerEncode
        }

        return 'native_writer_field_26_injected'
    } catch (err) {
        pushLog(`[hybrid fallback] error writer field 26: ${err.message}`)
        await sendTrackedMessage(sock, jid, { sticker: stickerBuffer }, { quoted: quotedMsg })
        await sendTrackedMessage(sock, jid, {
            audio: opusBuffer,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true
        })
        return 'fallback_dual_bubble'
    }
}

// ==========================================
// HELPER UNIVERSAL DOWNLOADER & JOB PROGRESS (DOWNTIK API v1.2.7) 🔥
// ==========================================
const fetchTakeServerMedia = async (platform, targetUrl) => {
    const endpoint = `${DOWNLOADER_BASE_URL}/${platform}?url=${encodeURIComponent(targetUrl)}`

    // Khusus /api/youtube/mp3 backend langsung streaming binary audio/mpeg
    if (platform === 'youtube/mp3') {
        return {
            raw: null,
            mediaUrl: endpoint,
            title: 'YouTube MP3 Audio',
            author: '',
            mediaType: 'audio',
            isAudio: true,
            allDownloads: []
        }
    }

    const { data } = await axios.get(endpoint, { timeout: 60000 })

    const res = data?.result || data
    const downloads = Array.isArray(res?.downloads) ? res.downloads : []

    const picked = downloads[0] || {}
    const mediaUrl = picked?.url || res?.url || res?.download_url || res?.video || res?.audio || data?.url || null
    const title = res?.title || data?.title || ''
    const author = res?.author?.username ? `@${res.author.username}` : (res?.author?.name || '')
    const mediaType = (res?.type || picked?.type || '').toLowerCase()
    const isAudio = mediaType === 'audio' || mediaType === 'mp3'

    return { raw: data, mediaUrl, title, author, mediaType, isAudio, allDownloads: downloads }
}

function buildProgressBar(percent) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)))
    const filled = Math.round(clamped / 10)
    const empty = 10 - filled
    return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] *${clamped}%*`
}

async function processVideoJobWithProgress(sock, jid, quotedMsg, options) {
    const { jobTitle, endpointPath, statusPrefix, videoBuffer, extraFields = {} } = options

    const statusMsg = await sendTrackedMessage(
        sock,
        jid,
        { text: `*⏳ ${jobTitle}*\n\n${buildProgressBar(0)}\n_mengunggah video ke server DownTik API..._` },
        { quoted: quotedMsg }
    )

    // Sesuai backend Multer: upload.single('videoFile') + body fields (targetFps / mode)
    const form = new FormData()
    const blob = new Blob([videoBuffer], { type: 'video/mp4' })
    form.append('videoFile', blob, `input_${Date.now()}.mp4`)
    for (const [k, v] of Object.entries(extraFields)) {
        form.append(k, String(v))
    }

    const res = await fetch(`${DOWNLOADER_BASE_URL}/${endpointPath}`, {
        method: 'POST',
        body: form
    })

    const text = await res.text()
    let startJson = null
    try { startJson = JSON.parse(text) } catch {}

    if (!res.ok) {
        const errMsg = startJson?.message || text.slice(0, 150)
        throw new Error(`HTTP ${res.status}: ${errMsg}`)
    }

    const jobId = startJson?.jobId
    if (!jobId) {
        throw new Error(startJson?.message || 'Server tidak mengembalikan jobId.')
    }

    let lastPercent = -1
    let lastStatus = ''
    const maxAttempts = 120 // maks ~4 menit polling

    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(r => setTimeout(r, 2000))

        let statusData = null
        try {
            const { data } = await axios.get(`${DOWNLOADER_BASE_URL}/${statusPrefix}/${jobId}`, { timeout: 15000 })
            statusData = data
        } catch {
            const { data } = await axios.get(`${DOWNLOADER_BASE_URL}/job/status/${jobId}`, { timeout: 15000 })
            statusData = data
        }

        // Sesuai response handleJobStatus: { status, type, mode, jobStatus, progress, message, result: { downloadUrl } }
        const jobStatus = String(statusData?.jobStatus || '').toLowerCase()
        const percent = Math.max(0, Math.min(100, Math.round(Number(statusData?.progress) || 0)))

        if (percent !== lastPercent || jobStatus !== lastStatus) {
            lastPercent = percent
            lastStatus = jobStatus
            const stageLabel = jobStatus === 'done'
                ? 'Selesai render!'
                : `Rendering di server (${percent}%)...`

            await editTrackedMessage(
                sock,
                jid,
                statusMsg.key,
                `*⚙️ ${jobTitle}*\n\n${buildProgressBar(percent)}\n📌 *Status:* ${stageLabel}`
            )
        }

        if (jobStatus === 'done') {
            const outputUrl = statusData?.result?.downloadUrl
            if (outputUrl) {
                await editTrackedMessage(
                    sock,
                    jid,
                    statusMsg.key,
                    `*✅ ${jobTitle}*\n\n${buildProgressBar(100)}\n_render kelar, mengirim video ke chat..._`
                )
                return outputUrl
            }
            throw new Error('Job selesai tapi downloadUrl kosong.')
        }

        if (jobStatus === 'error') {
            throw new Error(statusData?.message || 'Proses video gagal di server.')
        }
    }

    throw new Error('Timeout menunggu proses render selesai.')
}

let activeSock = null

async function connectToWhatsApp(savedPairingNumber = null, isReconnect = false) {
    const { version } = await fetchLatestBaileysVersion()
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR)

    let usePairing = false
    let cleanNomor = savedPairingNumber

    if (!state.creds.registered && !cleanNomor && !isReconnect) {
        if (process.stdin.isTTY) {
            console.log('\n==============================================')
            console.log('🔥 METODE LOGIN BOT WA - SEPUH DEV 2026 🔥')
            console.log('1. Pake QR Code (Buka laptop lu nyet 😭)')
            console.log('2. Pake Pairing Code (Kaum rebahan hp satu 🗿)')
            console.log('==============================================\n')

            const opsi = await question('pilih metode login (ketik 1 ato 2) bre: ')

            if (opsi.trim() === '2') {
                usePairing = true
                const nomorBot = await question('\nmasukin nomor wa bot lu (wajib awalan 62, contoh: 628123456789): ')
                cleanNomor = nomorBot.replace(/[^0-9]/g, '')
                if (cleanNomor.startsWith('0')) {
                    cleanNomor = '62' + cleanNomor.slice(1)
                }
            } else {
                console.log('\n[!] mode QR code aktif, meluncur gres... 🗿')
            }
        } else {
            pushLog('[!] Mode non-interaktif terdeteksi (PM2/Service/Boot), otomatis mode QR tanpa prompt...')
        }
    } else if (cleanNomor) {
        usePairing = true
    }

    pushLog('mencoba ngebuka koneksi aman ke server wa...')
    const sock = makeWASocket({
        auth: state,
        version: version,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        defaultQueryTimeoutMs: undefined,
        syncFullHistory: false
    })
    activeSock = sock

    let pairingRequested = false

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update

        if (qr && !sock.authState.creds.registered) {
            if (usePairing && cleanNomor && !pairingRequested) {
                pairingRequested = true
                try {
                    await new Promise((r) => setTimeout(r, 1500))
                    let code = await sock.requestPairingCode(cleanNomor)
                    code = code?.match(/.{1,4}/g)?.join('-') || code
                    console.log(`\n==============================================`)
                    console.log(`🔥 NIH KODE PAIRING LU (${cleanNomor}), BURUAN MASUKIN KE WA:`)
                    console.log(`👉  ${code}`)
                    console.log(`==============================================\n`)
                } catch (err) {
                    pairingRequested = false
                    pushLog(`gagal minta kode pairing bre: ${err.message}`)
                }
            } else if (!usePairing) {
                console.log('\nWOI SCAN QR INI BRE: 🗿')
                qrcodeTerminal.generate(qr, { small: true })
            }
        }

        if (connection === 'close') {
            isConnected = false
            const statusCode = lastDisconnect?.error?.output?.statusCode
            if (statusCode !== DisconnectReason.loggedOut) {
                pushLog(`koneksi putus (${statusCode || 'unknown'}), reconnect dalam 5 detik...`)
                setTimeout(() => { connectToWhatsApp(usePairing ? cleanNomor : null, true) }, 5000)
            } else {
                pushLog('sesi logout bre! hapus folder session_qr_stiker terus jalanin ulang.')
            }
        } else if (connection === 'open') {
            isConnected = true
            botNumber = sock.user?.id?.split(':')[0] || '-'
            pushLog(`Bot terhubung (${botNumber}) • Hybrid Mode Aktif • Dashboard di http://localhost:${DASHBOARD_PORT}`)
        }
    })

    // ==========================================
    // ANTI SIDER GRUP (SUPPORT MULTI-RECEIPT & LID 2026) 🔥
    // ==========================================
    const siderCooldown = new Map()
    const groupLidCache = new Map()

    async function resolveParticipantJid(groupJid, rawJid) {
        if (!rawJid) return null
        const cleanJid = rawJid.replace(/:\d+@/, '@')
        if (!cleanJid.endsWith('@lid')) return cleanJid

        try {
            let lidMap = groupLidCache.get(groupJid)
            if (!lidMap) {
                const meta = await sock.groupMetadata(groupJid)
                lidMap = new Map()
                for (const p of meta.participants || []) {
                    if (p.lid && p.id) {
                        lidMap.set(p.lid.replace(/:\d+@/, '@'), p.id.replace(/:\d+@/, '@'))
                    }
                }
                groupLidCache.set(groupJid, lidMap)
            }
            return lidMap.get(cleanJid) || cleanJid
        } catch {
            return cleanJid
        }
    }

    async function handleGroupReceipt(groupJid, receiptList) {
        if (!botConfig.antiSider) return
        if (!groupJid || !groupJid.endsWith('@g.us')) return
        if (!Array.isArray(receiptList) || receiptList.length === 0) return

        const myNum = sock.user?.id?.split(':')[0]?.split('@')[0]
        const myLid = sock.user?.lid?.split(':')[0]?.split('@')[0]

        for (const r of receiptList) {
            if (!r?.readTimestamp) continue

            const rawReader = r.userJid || r.participant || r.jid
            if (!rawReader) continue

            const resolvedJid = await resolveParticipantJid(groupJid, rawReader)
            if (!resolvedJid) continue

            const readerNum = resolvedJid.split('@')[0].split(':')[0]
            if (readerNum === myNum || readerNum === myLid) continue

            const cdKey = `${groupJid}_${readerNum}`
            const now = Date.now()
            if (siderCooldown.has(cdKey) && now - siderCooldown.get(cdKey) < 60000) continue
            siderCooldown.set(cdKey, now)

            pushLog(`[Anti-Sider] Terciduk baca chat di grup: ${readerNum}`)

            const kataSindiran = [
                `woi @${readerNum} terciduk lu cuma nyimak doang, ketik kek minimal p gitu biar kaga sider amat cok 😭🗿`,
                `eh ada hantu grup @${readerNum} aktif nih, nongol lu bre jangan jadi sider mulu elah 🥲`,
                `baca doang chatnya @${readerNum}? ngetik kagak sider iya wkwkwk absurd lu cok 😭`,
                `terdeteksi sider premium: @${readerNum} bilek cuma numpang lewat doang kagak asik lu wak 🗿`
            ]
            const teksRandom = kataSindiran[Math.floor(Math.random() * kataSindiran.length)]

            try {
                await sendTrackedMessage(sock, groupJid, { text: teksRandom, mentions: [resolvedJid] })
            } catch (err) {
                pushLog(`gagal ngirim sindiran anti sider: ${err.message}`)
            }
        }
    }

    sock.ev.on('message-receipt.update', async (events) => {
        if (!Array.isArray(events)) return
        for (const ev of events) {
            await handleGroupReceipt(ev?.key?.remoteJid, ev?.receipts || ev?.userReceipt)
        }
    })

    sock.ev.on('messages.update', async (updates) => {
        if (!Array.isArray(updates)) return
        for (const up of updates) {
            if (up?.userReceipt) {
                await handleGroupReceipt(up?.key?.remoteJid, up.userReceipt)
            }
        }
    })

    sock.ev.removeAllListeners('messages.upsert')

    // ==========================================
    // HYBRID HANDLER: SELF-BOT + PUBLIC BOT 🔥
    // ==========================================
    sock.ev.on('messages.upsert', async (event) => {
        try {
            if (!event.messages || event.messages.length === 0) return
            const m = event.messages[0]
            if (!m?.message) return
            if (m.key?.remoteJid === 'status@broadcast') return
            if (m.key?.id && botSentMessageIds.has(m.key.id)) return

            const isFromMe = Boolean(m.key?.fromMe)
            const msg = m.message
            const quotedMsg = msg.extendedTextMessage?.contextInfo?.quotedMessage || null

            const messageText = msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption || ''
            const command = messageText.trim().split(/\s+/)[0].toLowerCase()
            const args = messageText.trim().split(/\s+/).slice(1).join(' ')

            const directImage = msg.imageMessage || null
            const quotedImage = quotedMsg?.imageMessage || null
            const directVideo = msg.videoMessage || null
            const quotedVideo = quotedMsg?.videoMessage || null
            const quotedAudio = quotedMsg?.audioMessage || null

            const isKnownPrefix = command.startsWith('.') || command.startsWith('/') || command === 'p' || command === 'ping'
            if (!isKnownPrefix && !(isFromMe && directImage && !messageText) && !botConfig.aiSessionActive) {
                return
            }

            processedMessages += 1

            if (command === 'p' || command === 'ping') {
                return await sendTrackedMessage(sock, m.key.remoteJid, { text: `pong! ngerespon aman jaya bre [${os.platform()}] 🗿` })
            }

            if (command === '.menu' || command === '.help') {
                const localeDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                const localeTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/\./g, ':')

                const menuText = `◦ *Library:* Baileys V ${version.join('.')}
◦ *API Engine:* DownTik & Media Tools v1.2.7
◦ *OS:* ${os.platform()} (${os.arch()}) | Hybrid Mode

- Uptime : ${formatUptime()}
- Tanggal : ${localeDate}
- Waktu : ${localeTime}
- Dashboard : http://localhost:${DASHBOARD_PORT}

- *MAIN & STICKER MENU*
- .menu
- .ping / p
- .speedtest / .speed
- .stiker (reply foto / video gif)
- .saudio <teks/link> (reply foto / video, max 15s)
- .brat <teks + emoji>
- .smeme <atas|bawah> (reply foto)

- *📥 DOWNTIK & MEDIA TOOLS API v1.2.7*
- .tiktok / .tikdl <link>
- .instagram / .ig <link>
- .x / .twitter <link>
- .facebook / .fb <link>
- .threads <link>
- .youtube / .yt <link>
- .ytmp3 / .yta <link>
- .resolve <link>
- .patchvideo [60|120] (reply video + live progress)
- .hdr [sdr|hdr] (reply video + live progress)

- *🛠️ TOOLS MENU (INTEGRATED ENGINE)*
- /aistart (Nyalain Engine Web AI)
- /aiend (Matiin Engine Web AI)
- .ai <pertanyaan> (Tanya AI langsung)
- .qr / .qrcode <teks>
- .kalkulator <soal>
- .removebg / .nobg (reply foto)

- *System Inject:* Anti-Sider Grup [${botConfig.antiSider ? 'ACTIVE' : 'OFF'}]
  
_© 2026 sepuh dev - powered by downtik & takeserver api_`

                return await sendTrackedMessage(sock, m.key.remoteJid, { text: menuText })
            }

            if (command === '/aistart') {
                if (!isFromMe) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'khusus owner bot yang bisa nyalain mode ini bre 🗿' })
                saveConfig({ aiSessionActive: true })
                pushLog('AI Session diaktifkan lewat /aistart')
                await reactMsg(sock, m, '✅')
                return await sendTrackedMessage(sock, m.key.remoteJid, {
                    text: `*SYSTEM INTEGRATION INJECTED* 😭🔥\n\nstatus: *online*\nengine: *gemini-3.1-flash-lite server script*\nbilek: halo bre, gua udah standby! tanya apa aja bebas pake huruf kecil gres! 🗿`
                })
            }

            if (command === '/aiend') {
                if (!isFromMe) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'khusus owner bot yang bisa matiin mode ini bre 🗿' })
                saveConfig({ aiSessionActive: false })
                pushLog('AI Session dimatikan lewat /aiend')
                await reactMsg(sock, m, '✅')
                return await sendTrackedMessage(sock, m.key.remoteJid, {
                    text: `*SYSTEM INTEGRATION SUSPENDED* 🙃\n\nstatus: *offline*\nengine: *all_sessions storage locked*\npesan: obrolan berhasil ditutup gres! 🥲`
                })
            }

            // ==========================================
            // SPEEDTEST JARINGAN PERANGKAT PENGGUNA (.speedtest) 🔥
            // ==========================================
            if (command === '.speedtest' || command === '.speed') {
                pushLog('Menjalankan speedtest koneksi perangkat pengguna...')
                await reactMsg(sock, m, '⏳')

                try {
                    const st = await runDeviceSpeedtest()
                    const teksSpeed = `*⚡ DEVICE NETWORK SPEEDTEST ⚡*

📡 *ISP / Jaringan:* ${st.isp}
🌐 *IP Publik:* ${st.ip}

📶 *Ping (Latency):* *${st.pingMs} ms*
〰️ *Jitter:* *${st.jitterMs} ms*
⬇️ *Download:* *${st.downloadMbps} Mbps*
⬆️ *Upload:* *${st.uploadMbps} Mbps*

_diukur langsung dari koneksi perangkat pengguna • cloudflare edge_`
                    pushLog(`Speedtest selesai: DL ${st.downloadMbps} Mbps | UL ${st.uploadMbps} Mbps | Ping ${st.pingMs} ms`)
                    await reactMsg(sock, m, '✅')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: teksSpeed })
                } catch (err) {
                    pushLog(`error speedtest: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal ngetes speed koneksi perangkat lu bre, cek sinyal atau coba lagi! 🥲' })
                }
            }

            // ==========================================
            // UNIFIED DOWNLOADER v1.2.7 (TIKTOK, IG, X/TWITTER, FB, THREADS, YT, YTMP3, RESOLVE) 🔥
            // ==========================================
            const downloaderMap = {
                '.tt': 'tiktok',
                '.tiktok': 'tiktok',
                '.tikdl': 'tiktok',
                '.ig': 'instagram',
                '.instagram': 'instagram',
                '.x': 'x',
                '.twitter': 'twitter',
                '.twt': 'twitter',
                '.fb': 'fb',
                '.facebook': 'facebook',
                '.threads': 'threads',
                '.yt': 'youtube',
                '.youtube': 'youtube',
                '.ytmp4': 'youtube',
                '.ytmp3': 'youtube/mp3',
                '.yta': 'youtube/mp3',
                '.resolve': 'resolve'
            }

            if (downloaderMap[command]) {
                if (!args) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'link-nya mana cok? 😭' })
                const platform = downloaderMap[command]
                pushLog(`Downloader [${platform}] -> ${args.trim()}`)
                await reactMsg(sock, m, '⏳')

                try {
                    const { raw, mediaUrl, title, author, mediaType, isAudio } = await fetchTakeServerMedia(platform, args.trim())

                    if (platform === 'resolve') {
                        const resolvedUrl = mediaUrl || raw?.resolvedUrl || raw?.result?.resolvedUrl || raw?.url || '-'
                        const teksResolve = `*🔍 URL RESOLVE SUCCESS* 🗿\n\n📝 *Title:* ${title || '-'}\n👤 *Author:* ${author || '-'}\n📦 *Type:* ${mediaType || '-'}\n🔗 *Direct URL:* ${resolvedUrl}`
                        await reactMsg(sock, m, '✅')
                        return await sendTrackedMessage(sock, m.key.remoteJid, { text: teksResolve })
                    }

                    if (!mediaUrl) {
                        await reactMsg(sock, m, '❌')
                        return await sendTrackedMessage(sock, m.key.remoteJid, { text: `api *${platform}* ngerespon tapi link medianya kosong cok! 🥲` })
                    }

                    if (isAudio) {
                        await sendTrackedMessage(sock, m.key.remoteJid, {
                            audio: { url: mediaUrl },
                            mimetype: 'audio/mpeg',
                            ptt: false
                        })
                        return await reactMsg(sock, m, '✅')
                    }

                    const isImage = mediaType === 'image' || mediaType === 'photo' || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(mediaUrl)
                    const infoHeader = [title, author ? `👤 ${author}` : ''].filter(Boolean).join('\n')
                    const captionText = infoHeader ? `${infoHeader}\n\n*${platform.toUpperCase()} DOWNLOAD SUCCESS* 😭🔥` : `*${platform.toUpperCase()} DOWNLOAD SUCCESS* 😭🔥`

                    if (isImage) {
                        await sendTrackedMessage(sock, m.key.remoteJid, { image: { url: mediaUrl }, caption: captionText })
                    } else {
                        await sendTrackedMessage(sock, m.key.remoteJid, { video: { url: mediaUrl }, caption: captionText })
                    }
                    return await reactMsg(sock, m, '✅')
                } catch (e) {
                    pushLog(`error downloader [${platform}]: ${e.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: `gagal nembak api *${platform}* takeserver bre, cek server atau link-nya valid kagak! 🥲` })
                }
            }

            // ==========================================
            // VIDEO PROCESSOR: PATCH VIDEO (targetFps: 60|120) & CONVERT HDR (mode: sdr-to-hdr|hdr-to-sdr) 🔥
            // ==========================================
            if (command === '.patchvideo' || command === '.patchfps' || command === '.hdr' || command === '.converthdr' || command === '.sdr') {
                const targetVideo = directVideo || quotedVideo
                if (!targetVideo) {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'reply atau kirim video-nya dulu cok! 😭' })
                }

                const isHdrCmd = command === '.hdr' || command === '.converthdr' || command === '.sdr'
                const argLower = args.trim().toLowerCase()

                // Untuk patch-video: backend wajib field 'targetFps' (60 atau 120)
                const targetFps = argLower === '120' ? 120 : 60

                // Untuk convert-hdr: backend wajib field 'mode' ('sdr-to-hdr' atau 'hdr-to-sdr')
                const hdrMode = (command === '.sdr' || argLower === 'sdr' || argLower === 'hdr-to-sdr')
                    ? 'hdr-to-sdr'
                    : 'sdr-to-hdr'

                pushLog(`Video Processor [${isHdrCmd ? `convert-hdr (${hdrMode})` : `patch-video (${targetFps}fps)`}] dimulai...`)
                await reactMsg(sock, m, '⏳')

                try {
                    const stream = await downloadContentFromMessage(targetVideo, 'video')
                    let videoBuffer = Buffer.from([])
                    for await (const chunk of stream) { videoBuffer = Buffer.concat([videoBuffer, chunk]) }

                    const outputUrl = await processVideoJobWithProgress(sock, m.key.remoteJid, m, {
                        jobTitle: isHdrCmd ? `CONVERT VIDEO (${hdrMode.toUpperCase()})` : `PATCH VIDEO 1080P @ ${targetFps}FPS`,
                        endpointPath: isHdrCmd ? 'convert-hdr' : 'patch-video',
                        statusPrefix: isHdrCmd ? 'job/status' : 'patch-video/status',
                        videoBuffer,
                        extraFields: isHdrCmd ? { mode: hdrMode } : { targetFps }
                    })

                    await sendTrackedMessage(
                        sock,
                        m.key.remoteJid,
                        {
                            video: { url: outputUrl },
                            caption: `*${isHdrCmd ? hdrMode.toUpperCase() : `PATCH 1080P ${targetFps}FPS`} SUCCESS* 😭🔥\n\n_powered by DownTik & Media Tools API v1.2.7_`
                        },
                        { quoted: m }
                    )
                    return await reactMsg(sock, m, '✅')
                } catch (err) {
                    pushLog(`error video processor: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: `gagal proses video bre: ${err.message} 🥲` })
                }
            }

            // ==========================================
            // TOOLS MENU (.qr, .kalkulator, .removebg)
            // ==========================================
            if (command === '.qr' || command === '.qrcode') {
                if (!args) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'teksnya mana cok?' })
                await reactMsg(sock, m, '⏳')
                try {
                    const qrBuffer = await QRCode.toBuffer(args, { type: 'png', width: 512 })
                    await sendTrackedMessage(sock, m.key.remoteJid, { image: qrBuffer, caption: `*QR CODE SUCCESS* 😭🔥\n\n📝 *Text:* ${args}` })
                    return await reactMsg(sock, m, '✅')
                } catch {
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal generate qrcode bre 🥲' })
                }
            }

            if (command === '.kalkulator' || command === '.hitung') {
                if (!args) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'soalnya mana cok?' })
                try {
                    const sanitizeInput = args.replace(/[^0-9+\-*/().]/g, '')
                    const result = new Function(`return ${sanitizeInput}`)()
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: `*⚡ KALKULATOR SEPUH ⚡*\n\n📝 *Soal:* ${args}\n✅ *Hasil:* *${result}*\n\n_© sepuh bot_` })
                } catch { return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal hitung, format lu salah cok! 🥲' }) }
            }

            if (command === '.removebg' || command === '.nobg') {
                if (!botConfig.removeBgApiKey || botConfig.removeBgApiKey === 'API_KEY_REMOVEBG_LU_DISINI') {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'woi API Key Removebg belum lu pasang di dashboard port 3007! 😭' })
                }
                const imageMessage = directImage || quotedImage
                if (!imageMessage) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'reply fotonya mana cok? 😭' })
                await reactMsg(sock, m, '⏳')
                try {
                    const stream = await downloadContentFromMessage(imageMessage, 'image')
                    let buffer = Buffer.from([])
                    for await (const chunk of stream) { buffer = Buffer.concat([buffer, chunk]) }

                    const response = await axios.post(
                        'https://api.remove.bg/v1.0/removebg',
                        { image_file_b64: buffer.toString('base64'), size: 'auto' },
                        {
                            headers: {
                                'X-Api-Key': botConfig.removeBgApiKey,
                                'Content-Type': 'application/json'
                            },
                            responseType: 'arraybuffer'
                        }
                    )
                    await sendTrackedMessage(sock, m.key.remoteJid, { image: Buffer.from(response.data), caption: `*REMOVE BACKGROUND SUKSES* 😭🔥` })
                    return await reactMsg(sock, m, '✅')
                } catch (err) {
                    pushLog(`error removebg: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal remove background api limit atau key salah bre! 🥲' })
                }
            }

            // ==========================================
            // HYBRID SOUND STICKER: FOTO & VIDEO BERGERAK + AUDIO (.saudio - MAX 15 DETIK) 🔥
            // ==========================================
            if (command === '.saudio' || command === '.stikeraudio') {
                const targetImage = directImage || quotedImage
                const targetVideo = directVideo || quotedVideo

                if (!targetImage && !targetVideo) {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'reply foto atau video-nya dulu cok! 😭' })
                }
                if (targetImage && !args && !quotedAudio) {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'kalo foto kasih teks TTS, link mp3, atau reply VN/audio bre! contoh: .saudio anjay mabar' })
                }

                pushLog(`Render Sound Sticker (${targetVideo ? 'video' : 'foto'}) • max 15s • pack="${botConfig.packName}" author="${botConfig.authorName}"`)
                await reactMsg(sock, m, '⏳')

                try {
                    const isVideo = Boolean(targetVideo)
                    const mediaMsg = isVideo ? targetVideo : targetImage
                    const stream = await downloadContentFromMessage(mediaMsg, isVideo ? 'video' : 'image')

                    let mediaBuffer = Buffer.from([])
                    for await (const chunk of stream) { mediaBuffer = Buffer.concat([mediaBuffer, chunk]) }

                    const stickerBuffer = await createWebpSticker(mediaBuffer, botConfig.packName, botConfig.authorName, isVideo)

                    let audioInput
                    if (quotedAudio) {
                        const audStream = await downloadContentFromMessage(quotedAudio, 'audio')
                        let audBuf = Buffer.from([])
                        for await (const chunk of audStream) { audBuf = Buffer.concat([audBuf, chunk]) }
                        audioInput = audBuf
                    } else if (args && args.trim().startsWith('http')) {
                        audioInput = args.trim()
                    } else if (args && args.trim().length > 0) {
                        audioInput = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(args.trim())}&tl=id&client=tw-ob`
                    } else if (isVideo) {
                        audioInput = mediaBuffer
                    }

                    const opusData = await convertToOpusAudio(audioInput)
                    const modeDipakai = await sendHybridSoundSticker(sock, m.key.remoteJid, stickerBuffer, opusData, isVideo, m)
                    pushLog(`Sound sticker (${opusData.seconds}s) terkirim via ${modeDipakai}`)
                    await reactMsg(sock, m, '✅')
                } catch (err) {
                    pushLog(`error hybrid sound sticker: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal ngeracik sound sticker bre, pastiin video ada suaranya atau ffmpeg libopus aman! 🥲' })
                }
                return
            }

            // ==========================================
            // STIKER FOTO, VIDEO BERGERAK (.stiker), & MEME (.smeme) 🔥
            // ==========================================
            const isStickerCmd = command === '.stiker' || command === '.sticker' || command === '.smeme'

            if (isStickerCmd || (isFromMe && directImage && !messageText)) {
                const targetImage = directImage || quotedImage
                const targetVideo = directVideo || quotedVideo

                if (!targetImage && !targetVideo) {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'kirim atau reply foto/video-nya mana cok? 😭' })
                }

                if (command === '.smeme' && targetVideo) {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: '.smeme cuma buat foto bre, bukan video! 😭' })
                }

                try {
                    const isVideo = Boolean(targetVideo)
                    await reactMsg(sock, m, '⏳')

                    const mediaMsg = isVideo ? targetVideo : targetImage
                    const stream = await downloadContentFromMessage(mediaMsg, isVideo ? 'video' : 'image')
                    let buffer = Buffer.from([])
                    for await (const chunk of stream) { buffer = Buffer.concat([buffer, chunk]) }

                    if (command === '.smeme') {
                        if (!args) {
                            await reactMsg(sock, m, '❌')
                            return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'kasih teks atas|bawah cok!' })
                        }
                        const [top, bottom] = args.split('|')
                        const topText = top ? encodeURIComponent(top.trim().replace(/\s+/g, '_')) : '_'
                        const bottomText = bottom ? encodeURIComponent(bottom.trim().replace(/\s+/g, '_')) : '_'

                        const formData = new FormData()
                        formData.append('image', buffer.toString('base64'))
                        const uploadImg = await fetch('https://api.imgbb.com/1/upload?key=d0cdb267fc3579d5790a468e3f0b8929', { method: 'POST', body: formData })
                        const resJson = await uploadImg.json()
                        buffer = `https://api.memegen.link/images/custom/${topText}/${bottomText}.png?background=${resJson.data.url}`
                    }

                    const stickerBuffer = await createWebpSticker(buffer, botConfig.packName, botConfig.authorName, isVideo)
                    await sendTrackedMessage(sock, m.key.remoteJid, { sticker: stickerBuffer })
                    return await reactMsg(sock, m, '✅')
                } catch (err) {
                    pushLog(`error render stiker: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal render stiker cok 🥲' })
                }
            }

            // ==========================================
            // BRAT STRETCH HORIZONTAL + INLINE APPLE/TWEMOJI COLOR EMOJI 🔥
            // ==========================================
            if (command === '.brat') {
                if (!args) return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'teksnya mana cok? contoh: .brat tulus 😭🗿' })
                await reactMsg(sock, m, '⏳')

                try {
                    const font = await Jimp.loadFont(Jimp.FONT_SANS_64_BLACK)
                    const emojiRegex = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu

                    const emojiToCodepoint = (emojiStr) => {
                        return [...emojiStr]
                            .map(c => c.codePointAt(0).toString(16))
                            .filter(hex => hex !== 'fe0f')
                            .join('-')
                    }

                    const rawTokens = args.split(emojiRegex).filter(Boolean)
                    const tokens = []
                    for (const part of rawTokens) {
                        if (emojiRegex.test(part)) {
                            emojiRegex.lastIndex = 0
                            tokens.push({ type: 'emoji', value: part })
                        } else {
                            emojiRegex.lastIndex = 0
                            const words = part.split(/(\s+)/).filter(w => w.length > 0)
                            for (const w of words) {
                                tokens.push({ type: 'text', value: w })
                            }
                        }
                    }

                    const maxWidth = 492
                    const lineHeight = 74
                    const emojiSize = 58
                    let cursorX = 10
                    let cursorY = 10
                    const drawQueue = []

                    for (const tok of tokens) {
                        if (tok.type === 'text') {
                            if (/^\s+$/.test(tok.value)) {
                                if (cursorX > 10) cursorX += 18
                                continue
                            }
                            const w = Jimp.measureText(font, tok.value)
                            if (cursorX + w > maxWidth && cursorX > 10) {
                                cursorX = 10
                                cursorY += lineHeight
                            }
                            drawQueue.push({ type: 'text', value: tok.value, x: cursorX, y: cursorY })
                            cursorX += w + 12
                        } else {
                            if (cursorX + emojiSize > maxWidth && cursorX > 10) {
                                cursorX = 10
                                cursorY += lineHeight
                            }
                            drawQueue.push({ type: 'emoji', value: tok.value, x: cursorX, y: cursorY + 4 })
                            cursorX += emojiSize + 10
                        }
                    }

                    const canvasHeight = Math.max(240, cursorY + lineHeight + 25)
                    const tempCanvas = new Jimp(512, canvasHeight, 0xFFFFFFFF)

                    for (const item of drawQueue) {
                        if (item.type === 'text') {
                            tempCanvas.print(font, item.x, item.y, item.value)
                        } else {
                            let emojiImg = null
                            try {
                                const appleUrl = `https://emojicdn.elk.sh/${encodeURIComponent(item.value)}?style=apple`
                                const res = await axios.get(appleUrl, { responseType: 'arraybuffer', timeout: 4500 })
                                emojiImg = await Jimp.read(Buffer.from(res.data))
                            } catch {
                                try {
                                    const code = emojiToCodepoint(item.value)
                                    const twemojiUrl = `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${code}.png`
                                    const res2 = await axios.get(twemojiUrl, { responseType: 'arraybuffer', timeout: 4500 })
                                    emojiImg = await Jimp.read(Buffer.from(res2.data))
                                } catch {}
                            }
                            if (emojiImg) {
                                emojiImg.resize(emojiSize, emojiSize)
                                tempCanvas.composite(emojiImg, item.x, item.y)
                            }
                        }
                    }

                    tempCanvas.resize(512, 512, Jimp.RESIZE_BEZIER)
                    tempCanvas.blur(1)

                    const bratBuffer = await tempCanvas.getBufferAsync(Jimp.MIME_PNG)
                    const stickerBuffer = await createWebpSticker(bratBuffer, botConfig.packName, botConfig.authorName, false)
                    await sendTrackedMessage(sock, m.key.remoteJid, { sticker: stickerBuffer })
                    return await reactMsg(sock, m, '✅')
                } catch (err) {
                    pushLog(`error render brat: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal render brat emoji bre 🥲' })
                }
            }

            // ==========================================
            // ENGINE LIVE AI CHAT INJECTOR (.ai atau mode /aistart)
            // ==========================================
            const isExplicitAiCmd = command === '.ai'
            const isSelfChat = m.key?.remoteJid?.split('@')[0] === botNumber
            const shouldTriggerAutoAi = botConfig.aiSessionActive && !command.startsWith('.') && !command.startsWith('/') && (!isFromMe || isSelfChat)

            if (isExplicitAiCmd || shouldTriggerAutoAi) {
                const promptUser = isExplicitAiCmd ? args : messageText
                if (!promptUser || !promptUser.trim()) {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'mau nanya apa lu cok? ketik .ai <pertanyaan> 😭' })
                }

                if (!botConfig.geminiApiKey || botConfig.geminiApiKey === 'API_KEY_GEMINI_LU_DISINI') {
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'woi API KEY GEMINI belum lu pasang di dashboard port 3007! 😭' })
                }

                await reactMsg(sock, m, '⏳')
                try {
                    const urlGemini = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${botConfig.geminiApiKey}`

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
                    await reactMsg(sock, m, '✅')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: hasilBalesan })
                } catch (err) {
                    pushLog(`error gemini ai: ${err.message}`)
                    await reactMsg(sock, m, '❌')
                    return await sendTrackedMessage(sock, m.key.remoteJid, { text: 'gagal nembak api gemini, cek koneksi atau key-nya bre! 🥲' })
                }
            }
        } catch (globalErr) {
            pushLog(`error handler pesan: ${globalErr.message}`)
        }
    })

    sock.ev.on('creds.update', saveCreds)
}

function gracefulExit(signal) {
    pushLog(`Menerima sinyal ${signal}, menutup koneksi bot & dashboard...`)
    if (dashboardServer) dashboardServer.close()
    if (activeSock) {
        try { activeSock.end(undefined) } catch {}
    }
    process.exit(0)
}

process.on('SIGINT', () => gracefulExit('SIGINT'))
process.on('SIGTERM', () => gracefulExit('SIGTERM'))

startDashboardServer()
connectToWhatsApp()
