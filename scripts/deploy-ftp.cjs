/**
 * Script Deployment Otomatis KAGUM ke cPanel Hosting
 * Menggabungkan dua metode deployment:
 * 1. FTPS / FTP Langsung (Transfer file per file via basic-ftp)
 * 2. Fallback Webhook Auto-Updater cPanel (POST ZIP hasil build ke update.php)
 *
 * Menjamin GitHub Actions Workflow dapat menghubungkan & memperbarui cPanel secara otomatis.
 */
const ftp = require('basic-ftp');
const path = require('path');
const fs = require('fs');
const dns = require('dns').promises;

function writeStepSummary(markdown) {
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) {
    try {
      fs.appendFileSync(summaryFile, markdown + '\n');
    } catch (err) {
      // Abaikan jika gagal menulis summary
    }
  }
}

async function resolveIpv4(hostname) {
  try {
    const res = await dns.lookup(hostname, { family: 4 });
    return res.address;
  } catch (err) {
    return hostname;
  }
}

async function triggerWebhookUpdate(cpanelUrl) {
  console.log('\n====================================================');
  console.log('🔄 MENJALANKAN AUTO-UPDATER CPANEL (update.php POST)');
  console.log('====================================================');

  const zipPath = path.resolve(__dirname, '../public/cpanel-siap-upload.zip');
  if (!fs.existsSync(zipPath)) {
    console.error(`❌ File ZIP hasil build tidak ditemukan di: ${zipPath}`);
    return false;
  }

  const zipBuffer = fs.readFileSync(zipPath);
  const zipSizeKb = (zipBuffer.length / 1024).toFixed(1);
  const cleanBaseUrl = (cpanelUrl || 'https://kagum.min1purbalingga.sch.id').trim().replace(/\/+$/, '');
  const updateEndpoint = `${cleanBaseUrl}/update.php`;

  console.log(`📦 Paket ZIP  : ${zipPath} (${zipSizeKb} KB)`);
  console.log(`📡 Target URL : ${updateEndpoint}\n`);

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const formData = new FormData();
      const zipBlob = new Blob([zipBuffer], { type: 'application/zip' });
      formData.append('zip', zipBlob, 'cpanel-siap-upload.zip');
      formData.append('format', 'json');

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);

      const response = await fetch(updateEndpoint, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'KAGUM-AutoDeployer/2.0',
          'Cache-Control': 'no-cache',
        },
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const rawText = await response.text();
      let data = null;
      try {
        data = JSON.parse(rawText);
      } catch (parseErr) {
        console.error(
          `❌ Percobaan ${attempt}/${maxAttempts}: Respons server bukan JSON valid (HTTP ${response.status}). Potongan respons:\n${rawText.slice(0, 400)}`
        );
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }
        return false;
      }

      if (response.ok && data && data.status === 'success') {
        console.log('🎉 PEMBARUAN HOSTING CPANEL BERHASIL 100%!');
        console.log(`📦 Total File Terekstrak : ${data.total_files_extracted || 'Semua'}`);
        console.log(`⏰ Waktu Pembaruan       : ${data.updated_at || new Date().toISOString()}`);
        console.log(`🌐 URL Website           : ${cleanBaseUrl}\n`);

        writeStepSummary(`### 🎉 Deployment ke cPanel Berhasil!

| Indikator | Keterangan |
|---|---|
| **Status** | 🟢 **BERHASIL (SUCCESS)** |
| **Metode** | ⚡ Auto-Updater cPanel (\`update.php\` Multipart Upload) |
| **Target Website** | [${cleanBaseUrl}](${cleanBaseUrl}) |
| **Ukuran Paket ZIP** | ${zipSizeKb} KB |
| **Total File Diperbarui** | **${data.total_files_extracted || 'Semua'} file** (React build, API, aset, database) |
| **Waktu Selesai** | \`${data.updated_at || new Date().toISOString()}\` |
`);
        return true;
      } else {
        console.error(`❌ Percobaan ${attempt}/${maxAttempts}: Webhook mengembalikan error (HTTP ${response.status}): ${JSON.stringify(data)}`);
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }
        return false;
      }
    } catch (err) {
      console.error(`❌ Percobaan ${attempt}/${maxAttempts}: Gagal menghubungi endpoint update.php: ${err.message}`);
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      return false;
    }
  }
  return false;
}

async function tryFtpDeploy(host, port, user, password, remoteDir, localBuildDir, cleanHost, cpanelUrl) {
  console.log(`⏳ Mencoba koneksi FTPS ke ${host}:${port}...`);
  let client = new ftp.Client();
  client.ftp.verbose = false;
  client.ftp.timeout = 45000;

  let connected = false;

  // Coba FTPS TLS Explicit
  try {
    await client.access({
      host,
      port,
      user,
      password,
      secure: true,
      secureOptions: {
        rejectUnauthorized: false,
        servername: cleanHost,
      },
    });
    connected = true;
    console.log('✅ Berhasil terhubung via FTPS (TLS)!');
  } catch (tlsErr) {
    console.warn(`⚠️ FTPS gagal (${tlsErr.message}), mencoba fallback Plain FTP...`);
    client.close();

    // Coba Plain FTP
    client = new ftp.Client();
    client.ftp.verbose = false;
    client.ftp.timeout = 45000;

    try {
      await client.access({
        host,
        port,
        user,
        password,
        secure: false,
      });
      connected = true;
      console.log('✅ Berhasil terhubung via Plain FTP!');
    } catch (plainErr) {
      client.close();
      throw new Error(`Autentikasi FTP gagal: ${plainErr.message}`);
    }
  }

  if (!connected) return false;

  try {
    const initialPwd = await client.pwd();
    console.log(`📍 Posisi direktori aktif (PWD): ${initialPwd}`);

    const cleanTarget = (remoteDir || '').replace(/^\/+|\/+$/g, '');
    const candidates = Array.from(
      new Set(
        [
          cleanTarget,
          `/${cleanTarget}`,
          cleanTarget.replace(/^home\/[^/]+\//, ''),
          cleanTarget.replace(/^public_html\/?/, ''),
        ].filter(Boolean)
      )
    );

    let cdSuccess = false;
    for (const dirCandidate of candidates) {
      try {
        await client.cd(dirCandidate);
        cdSuccess = true;
        console.log(`✅ Masuk ke direktori "${dirCandidate}".`);
        break;
      } catch (e) {
        // Coba kandidat path berikutnya
      }
    }

    if (!cdSuccess) {
      console.log(`ℹ️ Tetap menggunakan direktori aktif FTP (${initialPwd}).`);
    }

    console.log('📤 Mengunggah berkas aplikasi ke cPanel...');
    await client.uploadFromDir(localBuildDir);
  } finally {
    client.close();
  }

  const cleanBaseUrl = (cpanelUrl || 'https://kagum.min1purbalingga.sch.id').trim().replace(/\/+$/, '');
  console.log('✅ Pengunggahan via FTP selesai.');
  writeStepSummary(`### 🎉 Deployment ke cPanel Berhasil via FTP!

| Indikator | Keterangan |
|---|---|
| **Status** | 🟢 **BERHASIL (SUCCESS)** |
| **Metode** | 🚀 Direct FTP/FTPS Upload |
| **Target Website** | [${cleanBaseUrl}](${cleanBaseUrl}) |
`);
  return true;
}

async function deploy() {
  console.log('====================================================');
  console.log('🚀 MEMULAI PIPELINE DEPLOYMENT OTOMATIS KAGUM');
  console.log('====================================================\n');

  const cpanelUrl =
    process.env.CPANEL_URL ||
    process.env.APP_URL ||
    'https://kagum.min1purbalingga.sch.id';

  const rawHost =
    process.env.FTP_SERVER ||
    process.env.FTP_HOST ||
    process.env.CPANEL_FTP_HOST ||
    process.env.CPANEL_SERVER ||
    process.env.CPANEL_HOST ||
    process.env.HOST ||
    process.env.SERVER ||
    'kagum.min1purbalingga.sch.id';

  let cleanHost = rawHost.trim().replace(/^ftps?:\/\//i, '').replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  let port = parseInt(process.env.FTP_PORT || '21', 10);
  if (cleanHost.includes(':')) {
    const parts = cleanHost.split(':');
    cleanHost = parts[0];
    port = parseInt(parts[1], 10) || port;
  }

  const rawUser =
    process.env.FTP_USERNAME ||
    process.env.FTP_USER ||
    process.env.CPANEL_FTP_USER ||
    process.env.CPANEL_USER ||
    process.env.USERNAME;

  const rawPassword =
    process.env.FTP_PASSWORD ||
    process.env.FTP_PASS ||
    process.env.CPANEL_FTP_PASSWORD ||
    process.env.CPANEL_PASSWORD ||
    process.env.PASSWORD;

  const user = rawUser ? rawUser.trim() : '';
  const password = rawPassword ? rawPassword.trim() : '';

  const remoteDir =
    process.env.FTP_SERVER_DIR ||
    process.env.FTP_DIR ||
    process.env.SERVER_DIR ||
    process.env.REMOTE_DIR ||
    process.env.TARGET_DIR ||
    'public_html/kagum.min1purbalingga.sch.id/';

  const localBuildDir = path.resolve(__dirname, '../.cpanel-build');
  const targetIp = await resolveIpv4(cleanHost);

  console.log(`📍 Server Target  : ${cleanHost} (${targetIp}):${port}`);
  console.log(`📁 Folder Target  : ${remoteDir}`);
  console.log(`🌐 URL Auto-Update: ${cpanelUrl}`);

  let ftpSuccess = false;

  // JALUR 1: Jika kredensial FTP tersedia, coba unggah langsung via FTP
  if (user && password && fs.existsSync(localBuildDir)) {
    const maskedUser = user.length > 3 ? user.substring(0, 3) + '***' : '***';
    console.log(`👤 Menguji Akun FTP: ${maskedUser}`);

    try {
      ftpSuccess = await tryFtpDeploy(targetIp, port, user, password, remoteDir, localBuildDir, cleanHost, cpanelUrl);
    } catch (ftpError) {
      console.warn(`\n⚠️ Jalur FTP menemui kendala: ${ftpError.message}`);
      console.log('➡️ Beralih otomatis ke Jalur 2 (Auto-Updater cPanel via update.php)...');
    }
  } else {
    console.log('ℹ️ Kredensial FTP belum dikonfigurasi di GitHub Secrets. Langsung menggunakan Jalur 2 (Auto-Updater cPanel via update.php)...');
  }

  if (ftpSuccess) {
    console.log('\n🎉 Pipeline selesai dengan sukses melalui Jalur FTP.');
    process.exit(0);
  }

  // JALUR 2: Upload ZIP hasil build via POST ke update.php di cPanel
  const webhookSuccess = await triggerWebhookUpdate(cpanelUrl);

  if (webhookSuccess) {
    console.log('🎉 Pipeline selesai dengan sukses melalui Jalur Auto-Updater cPanel.');
    process.exit(0);
  } else {
    console.error('\n❌ KEDUA METODE DEPLOYMENT GAGAL.');
    process.exit(1);
  }
}

deploy();
