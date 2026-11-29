# NEXTRADE AI — Read-Only Architecture & Engineering Demonstration

This directory (`public-showcase/`) contains a self-contained, responsive static website designed to showcase the software architecture, design specifications, and development milestones of **NEXTRADE AI** on GitHub Pages.

---

## 🔒 Demonstration Scope & Safety Notice

This website is a **static software architecture demonstration**:
- **No Operational Cloud Services**: Outlines designed cloud topology without running live cloud instances.
- **No Live Market Feeds**: Contains no active connections to real-time market data or exchange feeds.
- **No Active Schedulers**: Contains no running background trading loops or autonomous order placement.
- **Zero Real Execution**: Contains no broker integration, account connection, or execution capabilities.
- **Zero Credentials / Private Data**: Contains no API keys, client secrets, access tokens, database files, or personal information.
- **Purely Static & Client-Side**: Standard HTML5, CSS3, and modern fonts with zero backend dependencies or telemetry tracking.

---

## 🖥️ How to View Locally

You can view the showcase locally in any standard browser without running Node.js or Python backend servers:

### Option 1: Direct File Opening
Double-click `public-showcase/index.html` or open it directly in your browser:
```text
file:///C:/Users/pc/Desktop/NEXTAI Trading/public-showcase/index.html
```

### Option 2: Local HTTP Server (Python)
From the project root:
```bash
python -m http.server 8080 --directory public-showcase
```
Then visit: `http://localhost:8080`

---

## 🌐 How to Publish to GitHub Pages Safely

To publish this showcase to GitHub Pages for your repository (`https://github.com/nextaitrading-crypto/NEXTAI-Trading`):

### Recommended Method: GitHub Actions or Subdirectory Deployment

1. **Commit and Push `public-showcase/`** to your repository's `main` branch.
2. In GitHub, navigate to:
   **Settings** > **Pages**
3. Under **Build and deployment**:
   - **Source**: Deploy from a branch
   - **Branch**: `main`
   - **Folder**: `/public-showcase` (or root `/` if deployed on a dedicated `gh-pages` branch)
4. Click **Save**.
5. GitHub will deploy the static showcase at:  
   `https://nextaitrading-crypto.github.io/NEXTAI-Trading/`

---

## 📁 Directory Structure

```text
public-showcase/
├── index.html        # Main responsive read-only demonstration page
├── README.md         # This deployment and viewing guide
└── assets/
    └── styles.css    # Dark obsidian fintech stylesheet (pure CSS)
```
