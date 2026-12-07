# Complete Setup Guide - Chess.com Analyzer

## 🎯 Choose Your Platform

### Windows Users → [WINDOWS SETUP](#windows-setup)
### Mac Users → [MAC SETUP](#mac-setup)
### Linux Users → [LINUX SETUP](#linux-setup)

---

## WINDOWS SETUP

### Prerequisites Check

Before starting, verify you have:
- Windows 10 or later
- Administrator access (for installation)
- At least 2GB free disk space

### Step 1: Install Node.js

1. **Download Node.js**
   - Visit https://nodejs.org/
   - Download LTS (Long Term Support) version
   - Run the installer

2. **Installation Steps**
   - Click "Next" through the installer
   - Accept the license agreement
   - Keep default paths
   - Continue clicking "Next" to install
   - Restart your computer when prompted

3. **Verify Installation**
   - Open Command Prompt (Win + R → type `cmd` → OK)
   - Type: `node --version`
   - Should show something like: `v18.17.0`
   - Type: `npm --version`
   - Should show something like: `9.6.7`

### Step 2: Prepare Stockfish

Your Stockfish executable is already at:
```
C:\Users\timbe\Desktop\Cloudflared\stockfish-windows-x86-64-universal.exe
```

No action needed - it's ready to go!

### Step 3: Install Backend

1. **Open Command Prompt**
   - Win + R → type `cmd` → OK

2. **Navigate to Backend Directory**
   ```cmd
   cd C:\Users\timbe\Desktop\Cloudflared\chess-extension\backend
   ```

3. **Run Installation and Start**
   ```cmd
   start.bat
   ```

4. **Wait for Ready Message**
   
   You should see:
   ```
   ✓ Engines initialized
   🚀 Chess Stockfish Backend Server running on http://localhost:3000
   ✓ Loaded 100+ opening positions
   ✓ Endgame data: 12+ positions
   
   Call POST http://localhost:3000/init to initialize
   ```

   **Keep this Command Prompt window open!** The backend must stay running.

### Step 4: Install Browser Extension

1. **Open Chrome/Edge Extensions**
   - Type `chrome://extensions` in address bar (or `edge://extensions`)
   - Press Enter

2. **Enable Developer Mode**
   - Toggle "Developer mode" (top right corner)

3. **Load Unpacked Extension**
   - Click "Load unpacked"
   - Browse to: `C:\Users\timbe\Desktop\Cloudflared\chess-extension`
   - Click "Select Folder"

4. **Verify Installation**
   - Extension appears in your toolbar
   - Click extension icon
   - Should show: "✓ Backend Ready" (green)

5. **Test the Extension**
   - Go to https://www.chess.com
   - Start a game or puzzle
   - Click extension icon
   - Click "🔍 Analyze Position"
   - Should analyze the board!

---

## MAC SETUP

### Prerequisites Check

Before starting, verify you have:
- macOS 10.14 or later
- At least 2GB free disk space
- Homebrew installed (optional but recommended)

### Step 1: Install Node.js

**Option A: Using Homebrew (Recommended)**
```bash
brew install node
```

**Option B: Manual Installation**
1. Visit https://nodejs.org/
2. Download macOS Installer (LTS version)
3. Run the installer and follow prompts

**Verify Installation**
```bash
node --version
npm --version
```

### Step 2: Get Stockfish

**Option A: Using Homebrew**
```bash
brew install stockfish
```

**Option B: Download Binary**
1. Visit https://stockfishchess.org/
2. Download Mac binary
3. Place in `/usr/local/bin/`
4. Make executable: `chmod +x /usr/local/bin/stockfish`

### Step 3: Install Backend

1. **Open Terminal**
   - Cmd + Space → type "terminal" → Enter

2. **Navigate to Backend**
   ```bash
   cd ~/Desktop/Cloudflared/chess-extension/backend
   ```

3. **Make Script Executable**
   ```bash
   chmod +x start.sh
   ```

4. **Run the Launcher**
   ```bash
   ./start.sh
   ```

5. **Configure Stockfish Path**
   - Edit `.env` file
   - Find line: `STOCKFISH_PATH=/usr/local/bin/stockfish`
   - Adjust if your Stockfish is in different location
   - Restart: Ctrl+C then `./start.sh`

### Step 4: Install Browser Extension

1. **Open Chrome Extensions**
   - Type `chrome://extensions` in address bar

2. **Enable Developer Mode**
   - Toggle "Developer mode" (top right)

3. **Load Unpacked**
   - Click "Load unpacked"
   - Select: `~/Desktop/Cloudflared/chess-extension`

4. **Test It**
   - Go to chess.com
   - Click extension icon
   - Should show "✓ Backend Ready"
   - Analyze a position

---

## LINUX SETUP

### Prerequisites

- Ubuntu 18.04+ (or similar distro)
- At least 2GB free disk space
- `sudo` access

### Step 1: Install Node.js

**Using apt (Debian/Ubuntu)**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**Verify Installation**
```bash
node --version
npm --version
```

### Step 2: Install Stockfish

**Using apt**
```bash
sudo apt-get install stockfish
```

**Or from source**
```bash
# Download latest from https://stockfishchess.org/
wget https://github.com/official-stockfish/Stockfish/releases/download/sf_16/stockfish-ubuntu-x86-64-avx2
chmod +x stockfish-ubuntu-x86-64-avx2
sudo mv stockfish-ubuntu-x86-64-avx2 /usr/local/bin/stockfish
```

### Step 3: Install Backend

1. **Open Terminal**
   ```bash
   cd ~/Desktop/Cloudflared/chess-extension/backend
   ```

2. **Make Script Executable**
   ```bash
   chmod +x start.sh
   ```

3. **Install Dependencies and Start**
   ```bash
   ./start.sh
   ```

4. **For Background Execution (Optional)**
   ```bash
   nohup npm start &
   ```

### Step 4: Install Browser Extension

Same as Mac/Windows:
1. `chrome://extensions`
2. Enable Developer mode
3. Load unpacked → select extension folder
4. Test on chess.com

---

## ✅ Post-Installation

### Verify Everything Works

1. **Backend Check**
   - Visit http://localhost:3000/health in browser
   - Should show: `{"status":"ok","stockfish":"ready"}`

2. **Extension Check**
   - Extension icon shows green checkmark
   - "Backend Status" shows "✓ Backend Ready"

3. **Functional Test**
   - Go to chess.com puzzle
   - Click extension → "Analyze Position"
   - Should analyze within 5 seconds

### Common Issues

**"Backend Unavailable"**
- Backend not running
- Solution: Restart `start.bat` (Windows) or `./start.sh` (Mac/Linux)

**"Could not read board position"**
- Using wrong website or board not loaded
- Solution: Go to chess.com, load a game/puzzle, try again

**"Node not found"**
- Node.js not installed or in PATH
- Solution: Reinstall Node.js and restart computer

**Analysis very slow**
- Low CPU threads allocated
- Solution: Settings → Threads → increase to 4-8

---

## 🚀 Usage

### Quick Analysis
1. Open any chess.com page with a board
2. Click extension icon
3. Click "🔍 Analyze Position"
4. Wait for analysis

### Game Analysis
1. Find a completed game
2. Copy PGN (right-click game → "View PGN")
3. Extension → "Game Analysis" tab
4. Paste PGN → Click "📊 Analyze Game"
5. See accuracy and mistakes

### Customization
- Settings tab: Adjust depth, threads, hash memory
- Analysis Mode: Choose depth/time/nodes based on preference
- Performance Test: See NPS (nodes per second)

---

## 🔧 Troubleshooting

### Backend Won't Start

**Check if Stockfish path is correct:**
```bash
# Windows
"C:\Users\timbe\Desktop\Cloudflared\stockfish-windows-x86-64-universal.exe" --version

# Mac/Linux
stockfish --version
```

**Check if port 3000 is available:**
```bash
# Windows
netstat -ano | findstr :3000

# Mac/Linux
lsof -i :3000
```

### Extension Not Detecting Board

**Try these:**
1. Refresh chess.com page (F5)
2. Wait 3 seconds for board to load
3. Try different game/puzzle
4. Restart extension (reload in chrome://extensions)

### Very Slow Analysis

**Solutions:**
1. Reduce depth (10-15 instead of 25-30)
2. Reduce multi-line analysis (1 instead of 3-5)
3. Increase threads in settings
4. Close other CPU-intensive apps

---

## 📞 Getting Help

If you're stuck:

1. **Check Backend Logs**
   - Look at the backend terminal window
   - Error messages are shown there

2. **Test Health Endpoint**
   - Visit http://localhost:3000/health
   - Check the JSON response

3. **Verify File Paths**
   - Make sure all files are in correct locations
   - Check file permissions (especially on Mac/Linux)

4. **Try Fresh Install**
   - Delete `backend/node_modules`
   - Run installer again: `npm install && npm start`

---

## 🎓 Next Steps

1. **Learn Engine Settings**
   - Depth: Higher = more accurate but slower
   - Threads: Use all your CPU cores
   - Hash: Allocate more memory for better analysis

2. **Explore Features**
   - Try game analysis with your past games
   - Use opening book to study theory
   - Check endgame patterns

3. **Optimize Setup**
   - Run performance test to benchmark
   - Adjust settings based on your CPU
   - Fine-tune for your preferred speed/accuracy trade-off

---

## 📋 System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| RAM | 2GB | 4GB+ |
| CPU Cores | 2 | 4+ |
| Disk Space | 500MB | 1GB+ |
| Browser | Chrome 90+ | Latest |
| OS | Windows 10 / Mac 10.14 / Ubuntu 18.04 | Windows 11 / Mac 12+ / Ubuntu 22+ |

---

Good luck with your analysis! ♟️

**Questions or issues?** Check the README.md and troubleshooting sections above.
