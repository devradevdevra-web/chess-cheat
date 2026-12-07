# Chess.com Analyzer - Installation Guide

A powerful browser extension for analyzing chess.com positions with local Stockfish engine integration.

## ⚡ Quick Start (5 minutes)

### Step 1: Prerequisites
You need:
- **Windows 10/11** (or any OS with Node.js)
- **Node.js 16+** - [Download](https://nodejs.org/)
- **Stockfish executable** - Already included at: `C:\Users\timbe\Desktop\Cloudflared\stockfish-windows-x86-64-universal.exe`
- **Chrome, Edge, Brave, or any Chromium browser**

### Step 2: Install Backend

1. **Open Command Prompt or PowerShell**
   - Windows key + R → type `cmd` → Enter

2. **Navigate to backend folder**
   ```powershell
   cd "C:\Users\timbe\Desktop\Cloudflared\chess-extension\backend"
   ```

3. **Run the launcher**
   ```powershell
   start.bat
   ```
   
   Or manually:
   ```powershell
   npm install
   npm start
   ```

4. **Wait for initialization**
   You should see:
   ```
   ✓ Engines initialized
   🚀 Backend Server running on http://localhost:3000
   ```
   
   Keep this window open!

### Step 3: Install Browser Extension

1. **Open Chrome Extensions**
   - Type `chrome://extensions` in address bar
   - Enable "Developer mode" (top right toggle)

2. **Load Extension**
   - Click "Load unpacked"
   - Select: `C:\Users\timbe\Desktop\Cloudflared\chess-extension`

3. **Verify Installation**
   - Extension appears in toolbar
   - Green checkmark shows backend connected

4. **Test It**
   - Go to chess.com
   - Open any game/puzzle
   - Click extension icon
   - Click "🔍 Analyze Position"

## 📋 Detailed Setup

### For Other Browsers

**Microsoft Edge:**
- Same as Chrome - go to `edge://extensions`

**Brave:**
- Go to `brave://extensions`
- Same process as Chrome

**Google Chrome:**
- Already covered above

### Backend Configuration

The backend loads configuration from `.env` file in the backend folder.

Default settings:
```
STOCKFISH_PATH=C:\Users\timbe\Desktop\Cloudflared\stockfish-windows-x86-64-universal.exe
PORT=3000
ENGINE_THREADS=4
ENGINE_HASH=512
```

To customize:
1. Open `backend\.env` in notepad
2. Adjust values as needed
3. Restart the backend

### Troubleshooting

#### "Node.js not found"
- Node.js is not installed or not in PATH
- **Solution**: Install from https://nodejs.org/ and restart your computer

#### "Backend Unavailable"
- Backend server not running
- **Solution**: 
  1. Run `backend\start.bat`
  2. Wait for "🚀 Backend Server running on http://localhost:3000"
  3. Keep the window open
  4. Refresh chess.com tab

#### "Could not read board position"
- Board detection failed
- **Solution**:
  1. Make sure you're on chess.com (not lichess or other sites)
  2. Wait for board to fully load
  3. Refresh the page
  4. Try a different game/puzzle

#### "Analysis failed" or slow analysis
- Stockfish not responding
- **Solution**:
  1. Close backend window (Ctrl+C)
  2. Wait 2 seconds
  3. Run `backend\start.bat` again
  4. Try analysis again

#### Extension not loading
- File permissions or manifest issue
- **Solution**:
  1. Check that all files are in correct location
  2. Remove extension (trash icon on `chrome://extensions`)
  3. Close and reopen Chrome
  4. Load unpacked again

## 🔧 Usage Guide

### Basic Analysis
1. Go to any chess.com game/puzzle
2. Click extension icon → "🔍 Analyze Position"
3. Wait for analysis to complete
4. View evaluation, best move, and top moves

### Game Analysis
1. Copy a PGN from chess.com
   - Right-click game → "View PGN"
   - Ctrl+C to copy
2. Click extension → "Game Analysis" tab
3. Paste PGN into text area
4. Click "📊 Analyze Game"
5. View accuracy, blunders, mistakes

### Settings
- **Analysis Depth**: 10-30 plies (deeper = more accurate but slower)
- **Threads**: How many CPU cores to use (1-8)
- **Hash Memory**: Engine memory allocation (64-2048 MB)
- **Analysis Mode**: By depth, time, or nodes

### Performance Test
- Click "📊 Run Performance Test"
- Shows NPS (nodes per second)
- Useful for benchmarking your CPU

## 📊 Features

✅ **Real-time Analysis** - Instant board detection from chess.com  
✅ **Opening Book** - 100+ positions with ECO codes  
✅ **Endgame Tables** - Syzygy tablebase patterns  
✅ **Evaluation Graphs** - Visual position assessment  
✅ **Game Analysis** - Full PGN evaluation and move classification  
✅ **Multi-line Analysis** - See top 3-5 candidate moves  
✅ **Configurable Engine** - Control Stockfish parameters  
✅ **Performance Testing** - Benchmark your setup  

## 🎯 Best Practices

1. **For fastest analysis**: Use lower depth (15-20) and 1-3 lines
2. **For best accuracy**: Use depth 25-30 and multiple lines (but slower)
3. **For live games**: Use time-based analysis (500-1000ms per position)
4. **For study**: Use full depth (25+) with 3-5 lines

## 📞 Support

If you encounter issues:

1. **Check logs**: Look at backend window for error messages
2. **Verify backend**: Visit http://localhost:3000/health in browser
3. **Restart everything**: Close backend → Close extension → Restart both
4. **Update Node.js**: Make sure you have latest version

## 🔐 Privacy & Ethics

- All analysis happens locally on your computer
- No data sent to external servers
- For learning and analysis only
- Not for cheating on rated games (violates chess.com ToS)

## 🚀 Advanced Usage

### Custom Stockfish Paths
If you want to use a different Stockfish executable:

1. Edit `backend\.env`
2. Change `STOCKFISH_PATH` to your executable path
3. Restart backend

### Running on Different Port
1. Edit `backend\.env`
2. Change `PORT=3000` to desired port (e.g., `PORT=5000`)
3. Restart backend

### Docker (Advanced)
You can also run the backend in Docker:
```bash
docker build -t chess-analyzer .
docker run -p 3000:3000 chess-analyzer
```

## 📝 File Structure

```
chess-extension/
├── manifest.json          # Extension config
├── background.js          # Backend communication
├── content.js            # Chess.com board detector
├── popup.html/js/css     # UI components
├── icons/                # Extension icons
├── backend/
│   ├── server.js         # Express server
│   ├── engine.js         # Stockfish wrapper
│   ├── openingBook.js    # Opening database
│   ├── endgameTablebases.js  # Endgame patterns
│   ├── analyzer.js       # Game analyzer
│   ├── package.json      # Dependencies
│   ├── start.bat         # Launcher script
│   └── .env              # Configuration
├── INSTALL.md            # This file
└── README.md             # Feature documentation
```

## ✅ Verification Checklist

- [ ] Node.js installed and in PATH
- [ ] Stockfish executable exists at specified path
- [ ] Backend starts without errors
- [ ] Backend shows "🚀 Backend Server running on http://localhost:3000"
- [ ] Extension loads in `chrome://extensions`
- [ ] Backend status shows "✓ Backend Ready" (green)
- [ ] Can analyze positions on chess.com
- [ ] Game analysis works with PGN

## 🎓 Next Steps

1. Try analyzing different positions
2. Experiment with different engine settings
3. Analyze your games to find improvement areas
4. Use opening book to study theory
5. Check endgame patterns for practice

Enjoy analyzing! ♟️

---

**Version**: 1.0.0  
**Last Updated**: December 2024
