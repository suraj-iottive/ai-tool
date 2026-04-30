#!/bin/bash

echo "🚀 Starting AI PR Tool Setup..."

# Detect OS
OS="$(uname -s)"
echo "🖥️ Detected OS: $OS"

# Function to check and install dependencies
install_deps() {
    local missing=0
    if ! command -v node &> /dev/null; then missing=1; fi
    if ! command -v gh &> /dev/null; then missing=1; fi
    if ! command -v ollama &> /dev/null; then missing=1; fi

    if [ $missing -eq 0 ]; then
        echo "✅ All prerequisites are already installed."
        return 0
    fi

    echo "⚠️ Missing prerequisites detected. Attempting automatic installation..."

    if [ "$OS" = "Darwin" ]; then
        # macOS Auto-Installer
        if ! command -v brew &> /dev/null; then
            echo "🍺 Installing Homebrew..."
            /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        fi
        
        if ! command -v node &> /dev/null || ! command -v gh &> /dev/null; then
            echo "📦 Installing Node and GitHub CLI via Homebrew..."
            brew install node gh
        fi
        
        if ! command -v ollama &> /dev/null; then
            echo "🦙 Installing Ollama via Homebrew..."
            brew install --cask ollama
            echo "⚠️ IMPORTANT: Please open the Ollama app from your Applications folder to finish its background setup, then run this script again."
            exit 0
        fi
    elif [ "$OS" = "Linux" ]; then
        # Linux Auto-Installer
        if ! command -v node &> /dev/null || ! command -v gh &> /dev/null; then
            echo "📦 Installing Node and GitHub CLI via apt-get..."
            sudo apt-get update
            sudo apt-get install -y nodejs npm gh curl
        fi
        
        if ! command -v ollama &> /dev/null; then
            echo "🦙 Installing Ollama via script..."
            curl -fsSL https://ollama.com/install.sh | sh
        fi
    else
        echo "❌ Unsupported OS for automatic install. Please install Node, GitHub CLI (gh), and Ollama manually."
        exit 1
    fi
}

install_deps

# 2. Setup Node environment
echo "📦 Setting up Node dependencies..."
if [ ! -f "package.json" ]; then
    npm init -y
fi

# Clean up old modules just in case (as requested)
rm -rf node_modules package-lock.json
npm install
npm install husky --save-dev

# 3. Setup Husky Git Hooks
echo "🐶 Configuring Git Hooks (Husky)..."

# Ensure husky is initialized
npx husky init

# Fix git config if it wasn't set properly
git config core.hooksPath .husky

# Create the post-commit hook
cat << 'EOF' > .husky/post-commit
#!/bin/sh

# Export path for GUI Git clients (macOS)
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

# Run the AI PR tool after every commit
node ai-tool/scripts/ai-pr-only.js
EOF

# Make it executable
chmod +x .husky/post-commit

# 4. Pull the AI Model
echo "🧠 Pulling the AI model (llama3.2:1b - ~1.3GB)..."
ollama pull llama3.2:1b

echo "✅ Setup Complete! You are ready to go."
echo "💡 Usage: Use 'git commit -m \"your message [ai-pr]\"' to trigger the AI review."
