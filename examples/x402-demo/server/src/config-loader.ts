/**
 * FinAI x402 Server Configuration Loader
 * 
 * Universal configuration loader supporting:
 * 1. Simple Mode: Load from environment variables (single chain/token)
 * 2. Advanced Mode: Load from JSON file (multi-chain/token)
 */

import fs from 'fs';

// ============================================================================
// Configuration Types
// ============================================================================

export interface TokenConfig {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  scheme: 'exact' | 'exact-permit';
  version?: string;
  description?: string;
  enabled: boolean;
}

export interface NetworkConfig {
  id: string;
  name: string;
  enabled: boolean;
  recipient?: string; // Network-specific recipient address (overrides default)
  tokens: TokenConfig[];
}

export interface RouteConfig {
  description: string;
  amount: string;
  mimeType?: string;
  recipient?: string;
  networks?: string[];
  schemes?: string[];
}

export interface PaymentConfigFile {
  version: string;
  description?: string;
  networks: NetworkConfig[];
  routes?: Record<string, RouteConfig>;
  defaults?: {
    recipient?: string;
    amount?: string;
    paymentTimeout?: number;
    mimeType?: string;
  };
}

export interface ServerPaymentConfig {
  networks: Map<string, NetworkConfig>;
  routes: Map<string, RouteConfig>;
  defaults: {
    recipient: string;
    amount: string;
    paymentTimeout: number;
    mimeType: string;
  };
}

// ============================================================================
// Configuration Loader
// ============================================================================

export class PaymentConfigLoader {
  /**
   * Load configuration from environment or file
   */
  static load(): ServerPaymentConfig {
    const configFile = process.env.PAYMENT_CONFIG_FILE;
    const simpleMode = process.env.SIMPLE_MODE !== 'false';

    if (configFile && fs.existsSync(configFile)) {
      console.log(`📄 Loading payment config from: ${configFile}`);
      return this.loadFromFile(configFile);
    } else if (simpleMode) {
      console.log('⚙️  Loading payment config from environment (Simple Mode)');
      return this.loadFromEnv();
    } else {
      throw new Error('No payment configuration found. Set PAYMENT_CONFIG_FILE or use SIMPLE_MODE=true');
    }
  }

  /**
   * Load from JSON file (Advanced Mode)
   */
  private static loadFromFile(filePath: string): ServerPaymentConfig {
    try {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const config: PaymentConfigFile = JSON.parse(fileContent);

      // Validate and build configuration
      const networks = new Map<string, NetworkConfig>();
      config.networks.forEach(network => {
        if (network.enabled) {
          networks.set(network.id, network);
        }
      });

      const routes = new Map<string, RouteConfig>();
      if (config.routes) {
        Object.entries(config.routes).forEach(([path, routeConfig]) => {
          routes.set(path, routeConfig);
        });
      }

      const defaults = {
        recipient: config.defaults?.recipient || process.env.RECIPIENT_ADDRESS || '',
        amount: config.defaults?.amount || '1000000',
        paymentTimeout: config.defaults?.paymentTimeout || 300,
        mimeType: config.defaults?.mimeType || 'application/json',
      };

      console.log(`✅ Loaded ${networks.size} networks, ${routes.size} routes`);
      return { networks, routes, defaults };
    } catch (error) {
      throw new Error(`Failed to load payment config from ${filePath}: ${error}`);
    }
  }

  /**
   * Normalize address to checksum format (for EVM chains)
   */
  private static normalizeAddress(address: string, network: string): string {
    // For EVM chains, normalize to checksum format
    if (network.includes('ethereum') || network.includes('base') || network.includes('bsc') || 
        network.includes('polygon') || network.includes('arbitrum') || network.includes('optimism') ||
        network.includes('sepolia')) {
      try {
        // Import getAddress from viem dynamically
        const { getAddress } = require('viem');
        return getAddress(address);
      } catch (error) {
        console.warn(`⚠️  Failed to normalize address ${address}, using as-is:`, error);
        return address;
      }
    }
    // For non-EVM chains (like Solana), return as-is
    return address;
  }

  /**
   * Load from environment variables (Simple Mode)
   */
  private static loadFromEnv(): ServerPaymentConfig {
    const networkId = process.env.NETWORK || 'base-sepolia';
    const tokenAddress = process.env.TOKEN_ADDRESS || '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
    const scheme = (process.env.PAYMENT_SCHEME || 'exact') as 'exact' | 'exact-permit';
    const recipientAddress = process.env.RECIPIENT_ADDRESS;

    if (!recipientAddress) {
      throw new Error('RECIPIENT_ADDRESS is required in environment variables');
    }

    // Normalize recipient address to checksum format (EVM)
    // This ensures consistency with client-side address formatting
    const normalizedRecipient = this.normalizeAddress(recipientAddress, networkId);

    // Build single network configuration
    const tokenVersion = process.env.TOKEN_VERSION;
    const token: TokenConfig = {
      address: tokenAddress,
      name: process.env.TOKEN_NAME || 'USD Coin',
      symbol: process.env.TOKEN_SYMBOL || 'USDC',
      decimals: parseInt(process.env.TOKEN_DECIMALS || '6'),
      scheme: scheme,
      ...(tokenVersion && { version: tokenVersion }),
      description: `${process.env.TOKEN_NAME || 'Token'} on ${networkId}`,
      enabled: true,
    };

    const network: NetworkConfig = {
      id: networkId,
      name: networkId,
      enabled: true,
      tokens: [token],
    };

    const networks = new Map<string, NetworkConfig>();
    networks.set(networkId, network);

    const defaults = {
      recipient: normalizedRecipient,  // Use normalized address
      amount: process.env.PAYMENT_AMOUNT || '1000000',
      paymentTimeout: parseInt(process.env.PAYMENT_TIMEOUT || '300'),
      mimeType: 'application/json',
    };

    console.log(`✅ Loaded network: ${networkId}, token: ${token.symbol}, scheme: ${scheme}`);
    return { networks, routes: new Map(), defaults };
  }

  /**
   * Get payment requirements for a route
   */
  static getRouteRequirements(
    config: ServerPaymentConfig,
    routePath: string,
    network: string,
    token: string
  ): {
    scheme: string;
    network: string;
    asset: string;
    amount: string;
    recipient: string;
    description: string;
    mimeType: string;
    extra?: Record<string, any>;
  } | null {
    // Get network config
    const networkConfig = config.networks.get(network);
    if (!networkConfig) {
      console.warn(`Network ${network} not found in configuration`);
      return null;
    }

    // Get token config
    const tokenConfig = networkConfig.tokens.find(t => 
      t.address.toLowerCase() === token.toLowerCase() && t.enabled
    );
    if (!tokenConfig) {
      console.warn(`Token ${token} not found or not enabled on ${network}`);
      return null;
    }

    // Get route config or use defaults
    const routeConfig = config.routes.get(routePath);
    const amount = routeConfig?.amount || config.defaults.amount;
    // Priority: route recipient > network recipient > default recipient
    const recipient = routeConfig?.recipient || networkConfig.recipient || config.defaults.recipient;
    const description = routeConfig?.description || `Payment for ${routePath}`;
    const mimeType = routeConfig?.mimeType || config.defaults.mimeType;

    // Check if scheme is allowed for this route
    if (routeConfig?.schemes && !routeConfig.schemes.includes(tokenConfig.scheme)) {
      console.warn(`Scheme ${tokenConfig.scheme} not allowed for route ${routePath}`);
      return null;
    }

    // Check if network is allowed for this route
    if (routeConfig?.networks && !routeConfig.networks.includes(network)) {
      console.warn(`Network ${network} not allowed for route ${routePath}`);
      return null;
    }

    // Build extra field
    const extra: Record<string, any> = {
      name: tokenConfig.name,
      symbol: tokenConfig.symbol,
      decimals: tokenConfig.decimals,
    };

    if (tokenConfig.version) {
      extra.version = tokenConfig.version;
    }

    return {
      scheme: tokenConfig.scheme,
      network: network,
      asset: tokenConfig.address,
      amount: amount,
      recipient: recipient,
      description: description,
      mimeType: mimeType,
      extra: extra,
    };
  }

  /**
   * Get all supported payment kinds for facilitator
   */
  static getSupportedKinds(config: ServerPaymentConfig): Array<{
    scheme: string;
    network: string;
    tokens: string[];
  }> {
    const kinds: Array<{ scheme: string; network: string; tokens: string[] }> = [];

    config.networks.forEach((networkConfig, networkId) => {
      if (!networkConfig.enabled) return;

      const schemes = new Map<string, string[]>();
      
      networkConfig.tokens.forEach(token => {
        if (!token.enabled) return;
        
        if (!schemes.has(token.scheme)) {
          schemes.set(token.scheme, []);
        }
        schemes.get(token.scheme)!.push(token.address);
      });

      schemes.forEach((tokens, scheme) => {
        kinds.push({
          scheme,
          network: networkId,
          tokens,
        });
      });
    });

    return kinds;
  }

  /**
   * Pretty print configuration
   */
  static printConfig(config: ServerPaymentConfig): void {
    console.log('\n📋 Payment Configuration:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    console.log('\n🌐 Networks:');
    config.networks.forEach((network, id) => {
      console.log(`  ├─ ${id} (${network.name})`);
      network.tokens.forEach((token, idx) => {
        const prefix = idx === network.tokens.length - 1 ? '└' : '├';
        console.log(`  │  ${prefix}─ ${token.symbol} (${token.scheme})`);
        console.log(`  │     Address: ${token.address}`);
        console.log(`  │     Decimals: ${token.decimals}`);
      });
    });

    if (config.routes.size > 0) {
      console.log('\n🛣️  Routes:');
      config.routes.forEach((route, path) => {
        console.log(`  ├─ ${path}`);
        console.log(`  │  Description: ${route.description}`);
        console.log(`  │  Amount: ${route.amount}`);
        if (route.networks) {
          console.log(`  │  Networks: ${route.networks.join(', ')}`);
        }
        if (route.schemes) {
          console.log(`  │  Schemes: ${route.schemes.join(', ')}`);
        }
      });
    }

    console.log('\n⚙️  Defaults:');
    console.log(`  ├─ Recipient: ${config.defaults.recipient}`);
    console.log(`  ├─ Amount: ${config.defaults.amount}`);
    console.log(`  ├─ Timeout: ${config.defaults.paymentTimeout}s`);
    console.log(`  └─ MIME Type: ${config.defaults.mimeType}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }
}

