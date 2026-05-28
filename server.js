const express = require('express');
const { SMTPServer } = require('smtp-server');
const { simpleParser } = require('mailparser');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Available domains
const DOMAINS = ['mail.mynodes.dev', 'oncemailds.me'];

// In-memory email storage
const emailBoxes = {}; // { address: { created, emails: [] } }

// Clean up old mailboxes (older than 1 hour)
setInterval(() => {
  const now = Date.now();
  for (const addr in emailBoxes) {
    if (now - emailBoxes[addr].created > 60 * 60 * 1000) {
      delete emailBoxes[addr];
    }
  }
}, 5 * 60 * 1000);

// Generate random username
function generateUsername() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let name = '';
  for (let i = 0; i < 10; i++) {
    name += chars[Math.floor(Math.random() * chars.length)];
  }
  return name;
}

// Sanitize username (allow a-z 0-9 . _ -)
function sanitizeUsername(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32);
}

// API: List available domains
app.get('/api/domains', (req, res) => {
  res.json({ domains: DOMAINS });
});

// API: Generate email — supports custom username + domain
app.post('/api/generate', (req, res) => {
  const body = req.body || {};
  let username = sanitizeUsername(body.username || '');
  let domain = body.domain;

  if (!username) username = generateUsername();
  if (!domain || !DOMAINS.includes(domain)) {
    domain = DOMAINS[0];
  }

  const address = `${username}@${domain}`;
  if (!emailBoxes[address]) {
    emailBoxes[address] = { created: Date.now(), emails: [] };
  }
  res.json({ address, expires_in: 3600 });
});

// API: Get specific email address (create if not exists)
app.get('/api/mailbox/:address', (req, res) => {
  const address = req.params.address.toLowerCase();
  // Validate the domain
  const domain = address.split('@')[1];
  if (!DOMAINS.includes(domain)) {
    return res.status(400).json({ error: 'Invalid domain' });
  }
  if (!emailBoxes[address]) {
    emailBoxes[address] = { created: Date.now(), emails: [] };
  }
  const box = emailBoxes[address];
  res.json({
    address,
    emails: box.emails,
    created: box.created,
    expires_in: Math.max(0, Math.floor((box.created + 3600000 - Date.now()) / 1000))
  });
});

// API: Get single email
app.get('/api/mailbox/:address/email/:id', (req, res) => {
  const address = req.params.address.toLowerCase();
  const id = req.params.id;
  const box = emailBoxes[address];
  if (!box) return res.status(404).json({ error: 'Mailbox not found' });
  const email = box.emails.find(e => e.id === id);
  if (!email) return res.status(404).json({ error: 'Email not found' });
  res.json(email);
});

// API: Delete single email
app.delete('/api/mailbox/:address/email/:id', (req, res) => {
  const address = req.params.address.toLowerCase();
  const id = req.params.id;
  const box = emailBoxes[address];
  if (!box) return res.status(404).json({ error: 'Mailbox not found' });
  const before = box.emails.length;
  box.emails = box.emails.filter(e => e.id !== id);
  res.json({ success: true, deleted: before - box.emails.length });
});

// API: Delete all emails in mailbox
app.delete('/api/mailbox/:address/emails', (req, res) => {
  const address = req.params.address.toLowerCase();
  const box = emailBoxes[address];
  if (!box) return res.status(404).json({ error: 'Mailbox not found' });
  const count = box.emails.length;
  box.emails = [];
  res.json({ success: true, deleted: count });
});

// API: Stats
app.get('/api/stats', (req, res) => {
  const totalBoxes = Object.keys(emailBoxes).length;
  const totalEmails = Object.values(emailBoxes).reduce((s, b) => s + b.emails.length, 0);
  res.json({ total_mailboxes: totalBoxes, total_emails: totalEmails });
});

// SMTP Server to receive emails
const smtpServer = new SMTPServer({
  banner: 'mail.mynodes.dev SMTP Server',
  authOptional: true,
  disabledCommands: ['AUTH'],
  onData(stream, session, callback) {
    simpleParser(stream, {}, (err, parsed) => {
      if (err) return callback(err);

      const recipients = session.envelope.rcptTo.map(r => r.address.toLowerCase());
      recipients.forEach(rcpt => {
        if (emailBoxes[rcpt]) {
          emailBoxes[rcpt].emails.unshift({
            id: uuidv4(),
            from: parsed.from ? parsed.from.text : 'Unknown',
            subject: parsed.subject || '(No Subject)',
            date: parsed.date || new Date(),
            text: parsed.text || '',
            html: parsed.html || '',
            received: Date.now()
          });
          if (emailBoxes[rcpt].emails.length > 50) {
            emailBoxes[rcpt].emails = emailBoxes[rcpt].emails.slice(0, 50);
          }
        }
      });
      callback();
    });
  },
  onRcptTo(address, session, callback) {
    const rcpt = address.address.toLowerCase();
    const domain = rcpt.split('@')[1];
    if (DOMAINS.includes(domain)) {
      return callback();
    }
    return callback(new Error('Unknown recipient'));
  }
});

smtpServer.on('error', err => {
  console.error('SMTP Server error:', err);
});

const SMTP_PORT = 25;
const HTTP_PORT = 3000;

smtpServer.listen(SMTP_PORT, '0.0.0.0', () => {
  console.log(`SMTP server listening on port ${SMTP_PORT}`);
  console.log(`Accepting domains: ${DOMAINS.join(', ')}`);
});

app.listen(HTTP_PORT, () => {
  console.log(`Web server listening on port ${HTTP_PORT}`);
});
