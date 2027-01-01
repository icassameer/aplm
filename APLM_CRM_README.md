# APLM CRM — White-Label CRM Platform
> APLM Sales & Marketing | Powered by ICA — Innovation, Consulting & Automation

---

## 📋 PROJECT BLUEPRINT
*Share this file at the start of any new session to resume work instantly.*

---

## 🔗 Quick Reference

| Item | Detail |
|------|--------|
| **CRM URL** | https://crm.aplmsales.com ✅ LIVE |
| **Marketing Site** | https://aplmsales.com ✅ LIVE |
| **GitHub** | https://github.com/icassameer/aplm |
| **Branch** | `master` |
| **Domain** | aplmsales.com (GoDaddy) |
| **Server IP** | 203.174.22.119 (shared VPS with ICA CRM) |
| **Server Name** | crmicawebin (HostBet) |
| **SSH** | `ssh -p 2222 root@203.174.22.119` |
| **Working Dir** | /var/www/aplm-crm |
| **Website Dir** | /var/www/aplm-web |
| **OS** | Ubuntu 24.04 LTS |
| **VPS Plan** | Micro — 2 vCPU, 4GB RAM, 40GB NVMe |

---

## 🗄️ Database

| Item | Detail |
|------|--------|
| **Engine** | PostgreSQL 16 |
| **Database** | aplm_crm *(separate from ica_crm)* |
| **User** | postgres |
| **Password / URL** | In `DATABASE_URL` in the server `.env` only |
| **ORM** | Drizzle ORM |

---

## ⚙️ Server .env

Values live only in `/var/www/aplm-crm/.env` on the server. Never commit them.

| Variable | Used for |
|----------|----------|
| `PORT` | 5001 |
| `SESSION_SECRET` | Signing logins |
| `DATABASE_URL` | PostgreSQL connection |
| `CROSS_DB_URL` | Shared RC cache with ICA |
| `NODE_ENV`, `ALLOWED_ORIGINS` | App mode and allowed sites |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `SARVAM_API_KEY` | AI features |
| `RESEND_API_KEY`, `FROM_EMAIL`, `FROM_NAME` | Email |
| `RC_API_KEY`, `RC_API_URL` | RC Lookup (Surepass) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `ADDON_WEBHOOK_SECRET` | Payments (managed by Sameer/ICA) |

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + TailwindCSS + Shadcn UI |
| Backend | Express.js 5 + TypeScript |
| Database | PostgreSQL 16 + Drizzle ORM (aplm_crm) |
| AI Suite | Anthropic Claude — Haiku + Sonnet |
| Email | Resend API — FROM: support@aplmsales.com |
| Payments | Razorpay (managed by Sameer/ICA) |
| Process Manager | PM2 fork mode — port 5001 |
| Web Server | Nginx + SSL (Let's Encrypt) |
| Hosting | HostBet VPS 203.174.22.119 — shared with ICA CRM |

---

## 👥 Roles & Access (No MASTER_ADMIN)

| Role | Access |
|------|--------|
| AGENCY_ADMIN | Top-level — full agency control, leads, users, AI tools, reports, RC lookup, Calendar (everything). Only role that can change the status of a converted lead or delete it |
| TEAM_LEADER | Add leads, bulk upload, assign to telecallers, view team performance, edit lead name/phone. In Calendar and RC Lookup: all vehicles |
| TELE_CALLER | Own assigned leads — update status, remarks, WhatsApp, inline AI, Calendar (own leads only) |

> ⚠️ No MASTER_ADMIN in APLM CRM. Sameer manages subscription via ICA backend.

---

## 📅 Calendar

Month view plus a list. RC Lookup is a tab inside it for Agency Admin and Team Leader.

| Shown | Agency Admin | Team Leader | Telecaller |
|-------|:-:|:-:|:-:|
| Events and holidays | All | All | All |
| Lead follow-ups | All | Own team | Own leads |
| Insurance expiries with contact number | All | All | Vehicles of own leads |
| Edit or delete events | Any | Own | Own |

- The contact number comes from the lead whose remarks contain `RC: <number>`, which "Add as Lead" writes. Do not remove that text. Without a matching lead it says "Not available".

---

## 🔒 Converted Leads

- Once CONVERTED, only the Agency Admin can change the status or delete the lead. Others can still edit remarks and Team Leaders can reassign it.
- Changing the status away from CONVERTED deletes that lead's commission record.
- After 10 months a converted lead moves to RENEWAL automatically and is unlocked.

---

## 🚗 RC Lookup Limits

ENTERPRISE: 1,200 per year. PRO: 600 per year. (ICA uses monthly limits, so never copy ICA's `server/routes.ts` here.)
The same RC number is free for 7 days (cache shared with ICA).

---

## 🎨 Branding

| Asset | Status |
|-------|--------|
| Logo | ✅ aplm.jpeg — circular, in attached_assets/ |
| Primary Color | ✅ Purple #7c3aed / Indigo gradient |
| Login Theme | ✅ Dark purple/indigo gradient — professional |
| Company Name | ✅ APLM Sales & Marketing |
| Sidebar | ✅ APLM logo + "APLM CRM" + "Powered by ICA" |
| Support Email | support@aplmsales.com *(Resend domain pending verification)* |

---

## 🚀 PM2 & Server Commands

```bash
# Status
pm2 status

# Logs
pm2 logs aplm-crm --lines 50

# Deploy updates
cd /var/www/aplm-crm && git pull --ff-only origin master
cp -a dist /var/backups/aplm-crm-dist-$(date +%F-%H%M)   # keep the old build
npm run build && pm2 restart aplm-crm && pm2 logs aplm-crm --lines 20 --nostream

# If .env changed
pm2 restart aplm-crm --update-env

# ICA CRM runs as ica-crm on port 5000
```

---

## 🌐 Nginx Config

**File:** `/etc/nginx/sites-available/aplm-crm` (the live file also has SSL and rate limits; the website has its own file, `aplm-web`)

```nginx
server {
    listen 80;
    server_name crm.aplmsales.com;
    location / {
        proxy_pass http://localhost:5001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 🚀 APLM Agency Onboarding Flow

```
Step 1 — Sameer creates agency via DB/API on APLM instance
Step 2 — Create AGENCY_ADMIN account (username + password)
Step 3 — Activate subscription — select plan + days
Step 4 — Share credentials via WhatsApp
         URL: https://crm.aplmsales.com
         Username + Password
Step 5 — APLM Admin creates TEAM_LEADER + TELE_CALLER
Step 6 — TEAM_LEADER adds leads → assigns to telecallers
Step 7 — TELE_CALLERs call leads → use AI tools
```

---

## ✅ COMPLETED

| Task | Date |
|------|------|
| Project scoped and planned | Mar 28, 2026 |
| aplmsales.com domain purchased (GoDaddy) | Mar 28, 2026 |
| DNS A records configured (@ + www + crm → 203.174.22.119) | Mar 28, 2026 |
| /var/www/aplm-crm forked from ICA CRM v9.3 | Mar 28, 2026 |
| /var/www/aplm-web folder created | Mar 28, 2026 |
| aplm_crm PostgreSQL database created + migrations run | Mar 28, 2026 |
| .env configured (port 5001, aplm_crm, APLM Team) | Mar 28, 2026 |
| PM2 instance aplm-crm started (id 8, fork mode, port 5001) | Mar 28, 2026 |
| Nginx config created and enabled | Mar 28, 2026 |
| SSL certificate installed (certbot) | Mar 28, 2026 |
| crm.aplmsales.com — HTTP 200 LIVE ✅ | Mar 28, 2026 |
| PM2 saved (auto-restart on reboot) | Mar 28, 2026 |
| APLM logo applied (login + sidebar) | Mar 28, 2026 |
| Login page redesigned — dark purple/indigo theme | Mar 28, 2026 |
| Sidebar branding updated — APLM CRM + Powered by ICA | Mar 28, 2026 |
| GitHub repo created: icassameer/aplm | Mar 28, 2026 |
| Initial commit pushed + tagged v0.1 | Mar 28, 2026 |
| README + SOP updated | Mar 28, 2026 |

---

## ⏳ PENDING TASKS

| Task | Priority |
|------|----------|
| Verify aplmsales.com domain in Resend dashboard | 🟡 Medium |
| Setup support@aplmsales.com email (ImprovMX) | 🟡 Medium |
| Hide MASTER_ADMIN UI (WHITELABEL_MODE) | 🟡 Medium |

---

## 📁 Key File Locations

| File | Path |
|------|------|
| Backend entry | server/index.ts |
| Backend routes | server/routes.ts |
| Email functions | server/email.ts |
| DB schema | shared/schema.ts |
| Calendar | client/src/pages/calendar.tsx |
| Database scripts | script/sql/ |
| Login page | client/src/pages/login.tsx |
| Sidebar | client/src/components/app-sidebar.tsx |
| Nginx config | /etc/nginx/sites-available/aplm-crm |
| APLM website | /var/www/aplm-web/ |
| APLM logo | /var/www/aplm-crm/attached_assets/aplm.jpeg |
| .env | /var/www/aplm-crm/.env |

---

## 🔧 Troubleshooting

| Problem | Solution |
|---------|---------|
| Site not loading | `pm2 restart aplm-crm --update-env` |
| 502 Bad Gateway | `curl http://localhost:5001/api/auth/me` — rebuild if fails |
| Build failed | `npm run build 2>&1 \| grep ERROR` |
| Emails not sending | Check RESEND_API_KEY + verify aplmsales.com in Resend |
| DB error | `psql -U postgres -h localhost -d aplm_crm` |
| SSL expired | `certbot renew && systemctl reload nginx` |
| Calendar says "Contact: Not available" | No lead has `RC: <number>` in its remarks. Agency Admin: RC Lookup, then Add as Lead |
| Status box is greyed out | The lead is converted. Only the Agency Admin can change it |
| Browser showing old UI | Hard refresh — Ctrl+Shift+R |
| Does this affect ICA CRM? | No — isolated on port 5000 with ica_crm DB |

---

## 🏷️ Version History

| Version | Date | Changes |
|---------|------|---------|
| v9.9.0 | Jan 1, 2027 | Calendar for all roles, contact numbers from leads, converted-lead lock. Plan page and email show the real RC limits. |
| v9.8.x | Apr–Oct 2026 | Synced with ICA: attendance, commissions, RC Lookup, RENEWAL status, AI Proceeding fixes. RC limit set to 1,200/year. |
| v0.1 | Mar 28, 2026 | Project scoped. Domain purchased. Full infra setup. crm.aplmsales.com LIVE. APLM branding applied (logo, login, sidebar). GitHub repo created. README + SOP updated. |

---

*Last updated: January 1, 2027 | v9.9.0 | Sameer | ICA — Innovation, Consulting & Automation*
