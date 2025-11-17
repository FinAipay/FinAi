# FinAI x402 Protocol Comprehensive Demo

Complete FinAI x402 payment protocol demonstration with multi-chain and multi-scheme support:

- **EVM Chains**: Base Sepolia (ERC-3009 + EIP-2612)
- **SVM Chains**: Solana Devnet (SPL tokens)
- **Multi-schemes**: exact, exact-permit
- **Complete Error Handling**: 51 x402 standard error codes
- **Modern Architecture**: Full implementation based on TypeScript + Express + Viem

## 🏗️ Architecture Overview

This demo includes three core components of the x402 protocol:

- **Client**: Client application that initiates payment requests
- **Server**: Express server providing premium resources
- **Facilitator**: Service handling payment verification and blockchain settlement

## 🚀 Quick Start

### 1. Install Dependencies

```bash
# Navigate to examples from project root
cd examples/x402-demo
pnpm install
```

### 2. Configure Environment Variables

#### Client Configuration (client/.env)
```env
# Private key (for signing payment authorizations) - Testnet only
PRIVATE_KEY=0xyour-private-key

# Demo mode: all (complete) or specific test index (0=free test, 1=premium weather, 2=premium forecast)
DEMO_MODE=all

# Server URL - Choose EVM or SVM server
SERVER_URL=http://localhost:3001  # EVM server
# SERVER_URL=http://localhost:3002 # SVM server
```

#### Facilitator Configuration (facilitator/.env)
```env
# EVM private key (for paying gas fees) - Testnet only
EVM_PRIVATE_KEY=0xyour-evm-private-key

# SVM private key (for paying gas fees) - Testnet only
SVM_PRIVATE_KEY=your-svm-private-key

# RPC configuration - Supports custom RPC endpoints
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
SOLANA_DEVNET_RPC_URL=https://api.devnet.solana.com

# Service port
PORT=3000
```

> **⚠️ Security Notice**: Use only testnet private keys, never mainnet funds!

### 3. Get Test Tokens

#### Base Sepolia (EVM)
1. **Get test ETH**: Visit [Base Sepolia Faucet](https://sepoliafaucet.com/) or [Alchemy Faucet](https://sepoliafaucet.com/)
2. **Exchange USDC**: Use [Uniswap Sepolia](https://app.uniswap.org/) interface to exchange for USDC tokens
3. **Verify balance**: Use [Base Sepolia Explorer](https://sepolia.basescan.org/) to check account balance

#### Solana Devnet (SVM)
1. **Get test SOL**: Visit [Solana Faucet](https://faucet.solana.com/) and enter your wallet address
2. **Verify balance**: Use [Solana Explorer](https://explorer.solana.com/) to check Devnet network balance
3. **Optional SPL tokens**: For testing SPL tokens, create or obtain test tokens on Devnet

### 4. Start Services

Start three services in order (recommended to use three separate terminal windows):

#### Terminal 1 - Facilitator (Payment Processing Service)
```bash
pnpm dev:facilitator
```
Starts payment verification and blockchain settlement service, listening on port 3000.

#### Terminal 2 - Server (Premium API Server)
```bash
pnpm dev:server
```
Starts Express server providing premium weather API, listening on ports 3001 (EVM) and 3002 (SVM).

#### Terminal 3 - Client (Automated Test Client)
```bash
pnpm dev:client
```
Starts automated test client demonstrating complete x402 payment flow.

> **💡 Tip**: You can also use `pnpm start:all` to start all services at once (requires concurrently)

### 5. View Demo Results

Client runs automated test scenarios demonstrating the complete x402 protocol payment flow:

#### 🔍 Test Scenarios
1. **Free Resource Test** - `GET /api/free/status`
   - No payment required, returns service status directly
   - Verifies API connection is normal

2. **Premium Weather Data** - `GET /api/premium/weather/new-york`
   - Automatically triggers x402 payment flow
   - Demonstrates EVM chain payment (Base Sepolia + USDC)

3. **Premium Weather Forecast** - `GET /api/premium/forecast/new-york/3`
   - Automatically triggers x402 payment flow
   - Demonstrates SVM chain payment (Solana Devnet + SOL)

#### ⚡ Detailed Automatic Payment Flow
When requesting premium resources, the system executes the complete x402 protocol flow:

1. **Initial Request** → Client sends GET request to premium API
2. **402 Response** → Server returns `402 Payment Required` with payment requirements JSON
3. **Requirements Parsing** → Client automatically parses scheme, network, asset, amount parameters
4. **Scheme Selection** → Automatically selects appropriate payment scheme based on network type
5. **Signature Creation** → Creates EIP-712 or SVM signature using private key
6. **Payment Execution** → Sends request with payment header, Facilitator executes blockchain transaction
7. **Data Return** → Returns premium content and transaction details after confirmation

#### 🎛️ Demo Mode Configuration
```bash
# Run all test scenarios (recommended)
DEMO_MODE=all pnpm dev:client

# Run only free resource test
DEMO_MODE=0 pnpm dev:client

# Run only premium weather data test
DEMO_MODE=1 pnpm dev:client

# Run only premium weather forecast test
DEMO_MODE=2 pnpm dev:client
```

#### ✨ Core Features
- **🔧 Zero Configuration**: No preset payment parameters needed, fully dynamic acquisition
- **🌐 Multi-Chain Support**: Automatically adapts to EVM and SVM networks
- **🎯 Smart Scheme Selection**: Automatically selects ERC-3009, EIP-2612, or SPL schemes based on requirements
- **🤖 Fully Automatic Processing**: Free resources return directly, premium resources complete payment automatically

## 📋 API Endpoints Documentation

### 🌐 EVM Server (Port 3001)

| Method | Endpoint | Description | Payment Required |
|--------|----------|-------------|------------------|
| `GET` | `/api/free/status` | Service status information | Free |
| `GET` | `/api/premium/weather/:location` | Complete weather data | Requires x402 payment |
| `GET` | `/health` | Health check | Free |

### 🔗 SVM Server (Port 3002)

| Method | Endpoint | Description | Payment Required |
|--------|----------|-------------|------------------|
| `GET` | `/api/free/status` | Service status information | Free |
| `GET` | `/api/premium/weather/:location` | Complete weather data | Requires x402 payment |
| `GET` | `/health` | Health check | Free |

### ⚙️ Facilitator (Port 3000)

| Method | Endpoint | Description | Purpose |
|--------|----------|-------------|---------|
| `GET` | `/supported` | Get list of supported payment schemes | Scheme discovery |
| `POST` | `/verify` | Verify payment authorization signature | Payment verification |
| `POST` | `/settle` | Execute blockchain payment settlement | Transaction execution |
| `GET` | `/health` | Service health check | Monitoring |
| `GET` | `/metrics` | Performance metrics statistics | Operations monitoring |

> **📝 Note**: Premium APIs return `402 Payment Required` response with x402 payment requirements JSON

## 💰 Payment Details

Demo automatically selects appropriate payment schemes based on server payment requirements:

### 🎯 Supported Payment Schemes

| Scheme | Blockchain | Token Standard | Protocol Standard | Description |
|--------|------------|----------------|-------------------|-------------|
| **exact** | EVM (Base Sepolia) | ERC-20 | EIP-3009 | Authorized transfer (USDC) |
| **exact-permit** | EVM (Base Sepolia) | ERC-20 | EIP-2612 | Permit signature + transfer (USDC) |
| **exact** | SVM (Solana Devnet) | SPL | Native | SPL token transfer (SOL) |

### ⚡ Dynamic Payment Features

- **🔄 No Pre-configuration**: Payment parameters fully determined dynamically by server
- **🎯 Automatic Scheme Selection**: Client intelligently selects payment schemes based on server requirements
- **✍️ Smart Signing**: Automatically uses EIP-712 (EVM) or standard signatures (SVM) based on chain type
- **🔒 Security Isolation**: Private keys used only for signing, never transmitted to server

## 🔧 Configuration Guide

### 🖥️ Client Configuration

Client uses zero-configuration design, no manual payment parameter setup required:
- **🌐 Automatic Network Detection**: Automatically selects blockchain network based on server payment requirements
- **🎯 Dynamic Scheme Selection**: Automatically chooses the most suitable payment scheme based on server requirements
- **✍️ Smart Signing**: Automatically recognizes chain type, uses EIP-712 (EVM) or standard signatures (SVM)

### 🛡️ Network Support

Client supports automatic detection and configuration for the following networks:

| Network | Chain ID | Native Token | Status | Description |
|---------|----------|--------------|--------|-------------|
| **Base Sepolia** | 84532 | ETH | ✅ Built-in | USDC contract address pre-built |
| **Other EVM Networks** | Dynamic | Various | ✅ Supported | Configured dynamically via payment requirements |
| **Solana Devnet** | - | SOL | ✅ Supported | Auto-adapts Devnet/Mainnet |

### 🔐 Security Considerations

- **🧪 Testnet Only**: Use only testnet private keys, never mainnet funds
- **🔒 Local Signing**: Private keys used only for local signing, never transmitted to server
- **⚙️ Isolated Execution**: Facilitator handles blockchain transaction execution, private keys securely isolated
- **📊 Transparent Logging**: All transaction details are displayed for easy verification

## 🐛 Troubleshooting

### 🚨 Common Issues & Solutions

#### 1. **402 Payment Required Error**
**Symptom**: API returns 402 status code
**Solutions**:
- ✅ Ensure all three services (Facilitator, Server, Client) are running
- ✅ Check Facilitator logs to confirm support for requested payment scheme
- ✅ Verify environment variable configuration is correct

#### 2. **Network Connection Failed**
**Symptom**: `ECONNREFUSED` or connection timeout
**Solutions**:
- ✅ Check if server URL is correct (`http://localhost:3001` or `3002`)
- ✅ Confirm all services are started and listening on correct ports
- ✅ Verify firewall settings don't block local connections
- ✅ Check if ports are occupied by other programs

#### 3. **Transaction Failed**
**Symptom**: Payment process fails, showing transaction error
**Solutions**:
- ✅ Ensure account has sufficient test tokens and gas fees
- ✅ Check private key format is correct (EVM: starts with 0x, SVM: base58 format)
- ✅ Verify Facilitator wallet has sufficient funds to pay gas fees
- ✅ Confirm network RPC endpoints are working properly

#### 4. **Signature Error**
**Symptom**: Signature verification failed
**Solutions**:
- ✅ Verify private key format is correct and matches the correct network
- ✅ Ensure Client and Facilitator use the same private key
- ✅ Check network configuration consistency
- ✅ Confirm time synchronization (signatures have expiration)

#### 5. **Module Not Found Error**
**Symptom**: `Cannot find module` or dependency errors
**Solutions**:
- ✅ Run `pnpm install` to reinstall dependencies
- ✅ Check Node.js version (recommended 16+)
- ✅ Clean node_modules: `rm -rf node_modules && pnpm install`

### 📊 Logging Debug Guide

Client displays detailed payment flow logs:

```
🎯 Running Premium Weather (Base Sepolia)
📝 Testing premium weather API (requires payment)

📡 Test 1: Making payment request...
✅ Payment successful!
📊 Data received: { temperature: 22, condition: "sunny" }
🔗 Transaction: 0xabc123def456...
🌐 View on explorer: https://sepolia.basescan.org/tx/0xabc123
⏱️  Processing time: 3.2s
💰 Gas used: 65000
```

#### 🔍 Key Log Information Interpretation
- **✅ Free Resources**: `"No transaction (free resource)"` - Normal
- **✅ Premium Success**: Shows transaction hash, explorer link, processing time
- **❌ Payment Failed**: Shows specific error reasons and troubleshooting suggestions
- **🔍 Debug Mode**: Set `DEBUG=*` to view detailed internal logs

#### 🛠️ Advanced Debugging
```bash
# View detailed logs
DEBUG=x402:* pnpm dev:client

# Check service health status
curl http://localhost:3000/health
curl http://localhost:3001/health
curl http://localhost:3002/health

# View supported payment schemes
curl http://localhost:3000/supported
```

## 📚 Related Documentation

- [EIP-3009](https://eips.ethereum.org/EIPS/eip-3009) - ERC-3009 authorized transfer standard
- [EIP-2612](https://eips.ethereum.org/EIPS/eip-2612) - ERC-2612 Permit standard
- [EIP-712](https://eips.ethereum.org/EIPS/eip-712) - Ethereum structured data signing

## 🤝 Contributing

Welcome to submit issues and improvement suggestions!

- 🐛 [Report Issues](https://github.com/your-repo/issues)
- 💡 [Feature Suggestions](https://github.com/your-repo/discussions)
- 📖 [Documentation Improvements](https://github.com/your-repo/pulls)

---

**🎉 Enjoy the magic of x402 payment protocol! Making payments as natural as breathing.**
