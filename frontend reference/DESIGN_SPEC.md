# Code Crew — UI/UX Design Spec (Frontend Agent Reference)

Platform for CS students to find/join real project teams. Core surfaces: project discovery, applications, team workspace (chat, files, meetings), AI assistant, profile.
Stack context: React frontend, Spring Boot backend (example data uses Java/Spring Boot/React/PostgreSQL).

---

## 1. Brand

- **Name:** Code Crew
- **Tagline:** Real Projects. Real Teams.
- **Logo:** 3 people standing side by side (purple; tall hexagonal center figure, two shorter side figures, round heads). Files: `logo-icon.svg` (mark only), `logo-full.svg` (mark + "CODE CREW" + tagline).
  - Navbar/sidebar/auth: mark + "Code Crew" text (semi-bold, dark navy) inline, ~24–28px mark.
  - Favicon / mobile: mark only.
- **Tone:** friendly, youthful, professional. Light UI, purple-led, lots of whitespace, soft shadows.

## 2. Design Tokens

### Colors
| Token | Value (approx.) | Use |
|---|---|---|
| `--primary` | `#6D3CF0` (range `#7C3AED`–`#6D28D9`) | Buttons, active nav, links, accents |
| `--primary-hover` | `#5B2DD6` | Hover/pressed |
| `--primary-soft` | `#EEEAFD` | Active nav bg, chips, tag bg, AI bubbles |
| `--primary-softer` | `#F6F3FF` | Panels, auth right-side bg, input focus bg |
| `--bg` | `#F8F7FF` | App background |
| `--surface` | `#FFFFFF` | Cards, sidebar, topbar |
| `--border` | `#E6E3F5` | Card/input borders, dividers |
| `--text` | `#1E1B3A` | Headings, body |
| `--text-muted` | `#6B6880` | Secondary text, timestamps, placeholders |
| `--danger-dot` | `#E11D74` (pink/magenta) | Notification/unread badges |
| `--success` | `#22C55E` | Online/connected dot |

Hero headline accent line ("Build Your Future.") uses `--primary`; other headline lines `--text`.

### Typography
- Font: geometric/humanist sans — **Inter** or **Plus Jakarta Sans** (fallback `system-ui`).
- Hero H1: ~44–56px, weight 800, tight line-height (1.1).
- Page title (e.g. "Discover Projects"): 22–24px, 700.
- Card title: 15–16px, 600. Body: 14px. Meta/caption: 12px, muted.
- Logo wordmark: uppercase, wide letter-spacing (~0.2em), semi-bold.

### Shape / Elevation / Spacing
- Radius: buttons 8px, inputs 8px, cards 12px, chips pill (999px), avatars full, app-icon tiles 10px.
- Shadow: very soft (`0 2px 8px rgba(109,60,240,.06)`); borders 1px `--border`.
- Spacing scale: 4/8/12/16/24/32/48. Card padding 16–20px. Page gutter 24–32px.

### Components
- **Primary button:** filled purple, white text, 8px radius, 36–40px height. Full-width variant in cards/forms.
- **Secondary button:** white/transparent, border, dark text (e.g. "Learn More", "View", "Edit Skills").
- **Chip/tag:** pill, `--primary-soft` bg, purple/dark text, 12px (skills, categories, "Full-stack", "Remote").
- **Filter chip:** `All` active = solid purple; others = white w/ border.
- **Input:** white, 1px border, 8px radius, muted placeholder; label above (12–13px, medium).
- **Avatar:** circular; stacked group with overlap and white ring; "+N more" text.
- **Badge:** small magenta circle with count (Messages nav, bell).
- **Tabs:** underline style, active = purple text + 2px purple underline.
- **Icons:** thin outline icons (Lucide/Feather style), 18–20px; purple on active.

---

## 3. App Shell (authenticated pages)

- **Left sidebar (~200–220px, white):** logo top. Items (icon + label): Home, Discover, My Projects, Applications, Messages (magenta badge), Meetings, Profile. Active item = `--primary-soft` bg, purple text/icon, 8px radius.
- **Top bar:** global search ("Search projects, skills, or people...", with search icon), notification bell (badge dot), mail/notification icon, user chip (avatar + "Ryan Carter" / "Student").
- **Content area:** `--bg`, page title + subtitle, then content.
- **Workspace pages** use a *second* project-scoped sidebar (see §4.5).

---

## 4. Screens

### 4.1 Landing Page (`/`)
- **Navbar:** logo left; links Home, Projects, About; right: `Login` (text), `Get Started` (primary).
- **Hero (2 columns):**
  - H1 (3 lines): "Real Projects." / "Real Teams." / **"Build Your Future."** (last line purple)
  - Sub: "Join a community of students and work on real projects with real teams. Learn, build, and grow together."
  - Buttons: `Get Started` (primary), `Learn More` (secondary).
  - Right: illustration of 4 students collaborating around a laptop (purple/lavender palette, flat vector), floating chat bubble "Better together", floating round `</>` badge.
- **Feature row (3 items, icon in lavender tile + title + one-liner):**
  - Real Projects — "Work on meaningful projects"
  - AI Assistant — "Get help with your code and ideas"
  - Team Collaboration — "Chat, meet and build together"

### 4.2 Sign Up / Log In (`/auth`)
- Split layout: left white form (~50%), right `--primary-softer` panel with isometric dashboard/laptop illustration.
- **Left:** logo; H "Welcome to Code Crew"; sub "Join a community of students and work on real projects with real teams."
  - Buttons (outlined, full-width, brand icon): `Continue with Google`, `Continue with GitHub`
  - Divider "or"
  - Fields: Email address (placeholder `you@example.com`), Password (show/hide eye icon)
  - Row: ☑ Remember me · "Forgot password?" (purple link)
  - `Sign Up` primary full-width
  - Footer: "Already have an account? **Log in**"
- **Right:** headline "Your skills. Real opportunities." + sub "Find projects, join teams, and gain real-world experience while building your future."
- Single page toggles Sign Up ↔ Log In.

### 4.3 Discover Projects (`/discover`)
- Title "Discover Projects", sub "Find your next opportunity and join amazing teams."
- **Filter chips:** All, Frontend, Backend, Full-stack, Mobile, DevOps, AI · right: `Sort by` dropdown.
- **Grid:** 3 columns desktop. **Project card:**
  - Square lavender icon tile (top-left), title, 2 tags (stack category + domain)
  - 2-line description
  - Meta row: 👥 `N members` · `time ago`
  - Full-width `Apply` button (primary)
- Sample data:
  - E-Commerce Platform — Full-stack, Remote — "Build a modern e-commerce platform with Spring Boot and React." — 5 members, 2 days ago
  - AI Study Assistant — Frontend, AI — "An AI study assistant with real-time features using OpenAI." — 3 members, 1 day ago
  - DevOps Automation — DevOps, Cloud — "Automate deployment and monitoring using Docker, Kubernetes and AWS." — 4 members, 3 days ago
  - Mobile Fitness App — Mobile, Health — "A cross-platform fitness tracking app with real-time sync." — 6 members, 1 week ago
  - Social Media Platform — Full-stack, Social — "A social media platform with real-time chat and notifications." — 6 members, 4 days ago
  - Weather Dashboard — Frontend, API — "A weather dashboard with location search and forecasts." — 3 members, 5 days ago

### 4.4 Project Details (`/projects/:id`)
- **Header:** icon tile, title "E-Commerce Platform", tags (Full-stack, Remote), 🕒 "2 days ago"; right: `Apply` (primary) + `⋯` menu.
- **Tabs:** Overview · Requirements · Team · Files · GitHub
- **Left column (Overview):**
  - "About this project" — description paragraph
  - "Required Skills" chips: Java, Spring Boot, React, PostgreSQL, Git
  - "Team" — avatar stack + "4/5 members"
- **Right column:**
  - **Project Owner** card: avatar, "Ahmed Hassan", `@ahmedhassan`, role "Team Lead" (purple small text)
  - **Apply Now** card: "Send your CV and a short message about why you're a good fit." + `Upload CV` (primary, full-width) + hint "PDF, DOC, DOCX (Max 5MB)"

### 4.5 Workspace — Main Interface (`/workspace/:id/chat`)
- **Project sidebar:** project icon + "E-Commerce Platform" / "Team Workspace"; nav: Overview, **Chat** (active), AI Assistant, Files, Meetings, Members, Settings.
- **Header:** channel title; right: member avatar stack, `Join Meeting` (primary), `⋯`.
- **Center — Chat (`# general`):**
  - Messages: avatar, bold name, muted time, text; emoji reaction pills under message (e.g. ❤️ 5, 🎉 3, 👍 1).
  - Message with file attachment card: PDF icon, `payment-integration-docs.pdf`, `2.4 MB`.
  - Sample thread: Sarah Kim — "Hey everyone! I've pushed the latest changes to the backend." · Omar Ali — "Great! I'll test it and update the PR." · Mariam Ali — "Can someone help me with the payment integration?" · Ahmed Hassan — "Sure! I'm on it. I'll share the docs in a bit."
  - Composer pinned bottom: placeholder "Type a message...", attach, emoji, circular purple send button.
- **Right panel (~260px):**
  - **Team Members:** avatar + name + role (Ahmed Hassan — Team Lead; Sarah Kim — Frontend Developer; Omar Ali — Backend Developer; Mariam Ali — Frontend Developer; You — Backend Developer; "+2 more")
  - **Quick Actions:** `Upload File`, `Share Link`, `Schedule Meeting` (outlined rows with icons)

### 4.6 AI Assistant (workspace tab)
- Header: "AI Assistant", status line "● Connected: OpenAI" (green dot). Settings/gear icons top-right.
- Chat bubbles:
  - Assistant greeting (lavender bubble): "How can I help you today? You can ask me about the code, find files, explain concepts, or help you write code."
  - User message (right-aligned, lavender bubble): "Explain how the authentication works in this project."
  - Assistant answer: JWT flow as numbered list (1. User logs in with credentials. 2. Backend validates credentials. 3. If valid, it generates a JWT token. 4. Token is returned to the client. 5. Client includes it in the Authorization header for future requests.)
  - `View relevant files` outlined button + file chip `AuthController.java`
- Assistant avatar = purple circle w/ sparkle/AI icon.
- Composer: "Ask a question..." with emoji + send; footnote "AI has access only to the files you can see."

### 4.7 Meetings (`/workspace/:id/meetings`)
- Title "Team Meetings"; `+ Schedule Meeting` (primary, top-right).
- Tabs: **Upcoming** · Past
- Meeting rows (card per row): icon tile, title, date/time, attendee avatars, action button:
  - Weekly Sync — Today · 4:00 PM – 4:30 PM — `Join` (primary)
  - Project Planning — Fri, Apr 25 · 3:00 PM – 4:00 PM — `View` (outlined)
  - Team Standup — Mon, Apr 28 · 11:00 AM – 11:30 AM — `View` (outlined)

### 4.8 Profile / Settings (`/profile`)
- Title "Profile"; tabs: **Personal Info** · Skills · Resume · Settings
- **Left card:** large circular avatar, "Ryan Carter", "Student", `+ Edit Photo` link.
- **Middle card "Basic Information":** Full Name, Email (`ryan@example.com`), Bio (textarea, e.g. "Computer science student passionate about backend development and AI.").
- **Right card "Skills":** chips (Java, Spring Boot, React, PostgreSQL, Git, Docker) + `Edit Skills` outlined button.

### 4.9 Mobile (Responsive)
- Sidebar collapses to hamburger/drawer (landing shows hamburger in navbar).
- Landing: logo + menu icon, stacked hero (H1 → sub → `Get Started` → illustration).
- Discover: search bar, horizontally scrollable filter chips, single-column project cards with `Apply`.
- Chat: back arrow + `# general` header, messages, bottom composer (attach, emoji, send). Members/quick-actions panel moves to a sheet.
- Breakpoints (suggested): ≥1024 full layout; 768–1023 collapse right panels; <768 single column + drawer nav.

---

## 5. UX Notes
- Primary CTA per screen is always purple-filled; max one per card/section.
- Empty/loading states: lavender skeletons, same radius as final cards.
- Hover: cards lift slightly (shadow up), buttons darken to `--primary-hover`.
- Focus rings: 2px `--primary` at 30% opacity (accessibility).
- Auth: Google/GitHub OAuth + email/password. Apply flow: CV upload (PDF/DOC/DOCX ≤ 5MB) + short message.
- AI assistant is scoped to files the current user can access (show this footnote).
- Use placeholder data above as mock/seed content.
