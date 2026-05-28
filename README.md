# 📬 TempMail — mail.mynodes.dev

Layanan **temporary email** (email sekali pakai) yang ringan, cepat, dan privat. Mirip seperti `temp-mail.org` tapi self-hosted dengan domain sendiri.

🌐 **Live demo:** [mail.mynodes.dev](https://mail.mynodes.dev)

---

## ✨ Fitur

- 🎲 **Generate email random** dalam 1 klik
- ✏️ **Custom username** + pilihan domain (`mail.mynodes.dev` / `oncemailds.me`)
- 📨 **Inbox real-time** — auto-refresh email masuk
- 🗑️ **Hapus email** satu-per-satu atau clear semua sekaligus
- 🔒 **HTTPS** (Let's Encrypt SSL)
- ⏰ **Auto-expire** — mailbox dihapus otomatis setelah 1 jam
- 💾 **In-memory** — gak ada email yang disimpan di disk

---

## 🛠️ Tech Stack

| Layer | Tech |
|-------|------|
| Backend | Node.js + Express |
| SMTP Server | `smtp-server` + `mailparser` |
| Frontend | HTML + CSS + Vanilla JS |
| Web Server | Nginx (reverse proxy + SSL) |
| Process Manager | systemd / pm2 |

---

## 📂 Struktur Project

```
tempmail/
├── server.js          # Backend: Express API + SMTP server
├── package.json       # Dependencies
└── public/
    └── index.html     # Frontend UI
```

---

## 🚀 Install & Run

### 1. Clone repo

```bash
git clone https://github.com/jagoan-node/tempmail.git
cd tempmail
```

### 2. Install dependencies

```bash
npm install
```

### 3. Jalankan server

```bash
npm start
```

Server akan listen di:
- **Port 3000** — Web (HTTP API + frontend)
- **Port 25** — SMTP (terima email masuk)

---

## ⚙️ Setup Production (Nginx + SSL)

### 1. Setup DNS

Arahkan A record domain ke IP VPS lo:
```
mail.mynodes.dev   A   <IP-VPS>
```

Tambah MX record biar email bisa masuk:
```
mail.mynodes.dev   MX   10  mail.mynodes.dev
```

### 2. Setup Nginx reverse proxy

```nginx
server {
    listen 443 ssl http2;
    server_name mail.mynodes.dev;

    ssl_certificate     /etc/letsencrypt/live/mail.mynodes.dev/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mail.mynodes.dev/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### 3. SSL (Let's Encrypt)

```bash
certbot --nginx -d mail.mynodes.dev
```

### 4. Auto-start dengan systemd

Buat `/etc/systemd/system/tempmail.service`:

```ini
[Unit]
Description=TempMail Service
After=network.target

[Service]
Type=simple
WorkingDirectory=/var/www/tempmail
ExecStart=/usr/bin/node server.js
Restart=always
User=root

[Install]
WantedBy=multi-user.target
```

Lalu:
```bash
systemctl enable --now tempmail
```

---

## 📡 API Reference

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/api/domains` | List domain yang tersedia |
| `POST` | `/api/generate` | Generate email baru (random/custom) |
| `GET` | `/api/mailbox/:address` | Ambil semua email di mailbox |
| `GET` | `/api/mailbox/:address/email/:id` | Ambil 1 email by ID |
| `DELETE` | `/api/mailbox/:address/email/:id` | Hapus 1 email |
| `DELETE` | `/api/mailbox/:address/emails` | Clear semua email |
| `GET` | `/api/stats` | Stats server (total mailbox, email) |

### Contoh Generate Email

```bash
curl -X POST https://mail.mynodes.dev/api/generate \
  -H "Content-Type: application/json" \
  -d '{"username": "jp", "domain": "mail.mynodes.dev"}'
```

Response:
```json
{
  "address": "jp@mail.mynodes.dev",
  "expires_in": 3600
}
```

---

## ⚠️ Catatan

- **DigitalOcean** memblok port 25 outbound — tapi inbound (terima email) tetap bisa
- Mailbox **otomatis hapus** setelah 1 jam tanpa aktivitas
- Semua email **disimpan di RAM** — restart server = email hilang (by design, biar privat)
- Cocok buat: signup test, verifikasi sekali pakai, hindari spam

---

## 📝 Lisensi

MIT — bebas pake, modify, dan distribusi.

---

## 👤 Author

Dibuat oleh **[@jagoan-node](https://github.com/jagoan-node)**

🌐 [mail.mynodes.dev](https://mail.mynodes.dev)
