/**
 * Configuration System Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ConfigurationManager } from './manager';
import { DefaultConfigProvider } from './providers/default';
import { EnvironmentConfigProvider } from './providers/env';
import { FileConfigProvider } from './providers/file';
import { writeFileSync, unlinkSync, existsSync } from 'fs';
import { resolve } from 'path';

describe('Configuration System', () => {
  let manager: ConfigurationManager;
  let tempConfigFile: string;

  beforeEach(() => {
    manager = new ConfigurationManager([
      new DefaultConfigProvider(),
    ]);
  });

  afterEach(() => {
    if (tempConfigFile && existsSync(tempConfigFile)) {
      unlinkSync(tempConfigFile);
    }
  });

  describe('ConfigurationManager', () => {
    it('should load default configuration', async () => {
      const config = await manager.load();

      expect(config.application.name).toBe('FinAI');
      expect(config.application.port).toBe(3000);
      expect(config.facilitator.enabled).toBe(true);
      expect(config.facilitator.supportedSchemes).toEqual(['exact', 'exact-permit']);
    });

    it('should merge configurations from multiple providers', async () => {
      // Create a temporary config file
      tempConfigFile = resolve('./test-config.json');
      const testConfig = {
        application: {
          name: 'TestApp',
          port: 4000,
        },
        chains: {
          ethereum: {
            name: 'Ethereum',
            type: 'evm',
            rpcUrl: 'https://eth-mainnet.g.alchemy.com/v2/test',
            chainId: 1,
            nativeCurrency: {
              name: 'Ether',
              symbol: 'ETH',
              decimals: 18,
            },
          },
        },
      };

      writeFileSync(tempConfigFile, JSON.stringify(testConfig, null, 2));

      // Create manager with file provider
      const fileManager = new ConfigurationManager([
        new DefaultConfigProvider(),
        new FileConfigProvider(tempConfigFile),
      ]);

      const config = await fileManager.load();

      // Should merge default and file config
      expect(config.application.name).toBe('TestApp'); // Overridden
      expect(config.application.version).toBe('1.0.0'); // From default
      expect(config.application.port).toBe(4000); // Overridden
      expect(config.chains.ethereum).toBeDefined();
      expect(config.chains.ethereum.name).toBe('Ethereum');
    });

    it('should validate configuration', async () => {
      const config = await manager.load();
      const validation = await manager.validate(config);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should get and set configuration values', async () => {
      await manager.load();

      // Test get
      expect(manager.get('application.name')).toBe('FinAI');
      expect(manager.get('application.port')).toBe(3000);

      // Test set
      await manager.set('application.name', 'UpdatedApp');
      expect(manager.get('application.name')).toBe('UpdatedApp');

      // Test nested set
      await manager.set('facilitator.settlement.confirmations', 6);
      expect(manager.get('facilitator.settlement.confirmations')).toBe(6);
    });

    it('should handle configuration updates', async () => {
      await manager.load();

      let updateCount = 0;
      manager.watch(() => {
        updateCount++;
      });

      await manager.updateConfig({
        application: {
          name: 'UpdatedName',
        },
      });

      expect(updateCount).toBe(1);
      expect(manager.get('application.name')).toBe('UpdatedName');
    });
  });

  describe('EnvironmentConfigProvider', () => {
    it('should load configuration from environment variables', async () => {
      // Set environment variables
      process.env.FINAI_NAME = 'EnvApp';
      process.env.FINAI_PORT = '5000';
      process.env.FINAI_SUPPORTED_SCHEMES = 'exact,exact-permit,batch';

      const envProvider = new EnvironmentConfigProvider();
      const config = await envProvider.load();

      expect(config.application?.name).toBe('EnvApp');
      expect(config.application?.port).toBe(5000);
      expect(config.facilitator?.supportedSchemes).toEqual(['exact', 'exact-permit', 'batch']);

      // Clean up
      delete process.env.FINAI_NAME;
      delete process.env.FINAI_PORT;
      delete process.env.FINAI_SUPPORTED_SCHEMES;
    });

    it('should handle transformation functions', async () => {
      process.env.FINAI_PORT = '8080';
      process.env.FINAI_SUPPORTED_NETWORKS = 'ethereum,bsc';

      const envProvider = new EnvironmentConfigProvider();
      const config = await envProvider.load();

      expect(config.application?.port).toBe(8080); // Should be parsed as number
      expect(config.facilitator?.supportedNetworks).toEqual(['ethereum', 'bsc']); // Should be split

      // Clean up
      delete process.env.FINAI_PORT;
      delete process.env.FINAI_SUPPORTED_NETWORKS;
    });
  });

  describe('FileConfigProvider', () => {
    it('should load configuration from JSON file', async () => {
      tempConfigFile = resolve('./test-file-config.json');
      const testConfig = {
        application: {
          name: 'FileApp',
          environment: 'production',
        },
        security: {
          jwt: {
            secret: 'test-secret',
          },
        },
      };

      writeFileSync(tempConfigFile, JSON.stringify(testConfig, null, 2));

      const fileProvider = new FileConfigProvider(tempConfigFile);
      const config = await fileProvider.load();

      expect(config.application?.name).toBe('FileApp');
      expect(config.application?.environment).toBe('production');
      expect(config.security?.jwt.secret).toBe('test-secret');
    });

    it('should handle missing file gracefully', async () => {
      const fileProvider = new FileConfigProvider('./nonexistent.json');
      const config = await fileProvider.load();

      expect(config).toEqual({});
    });
  });
});
