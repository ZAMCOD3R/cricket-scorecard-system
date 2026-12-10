import { NextResponse } from 'next/server';
import os from 'os';

/**
 * Returns the best candidate LAN IPv4 address for local phone testing,
 * avoiding internal, loopback, virtual (WSL, Hyper-V, vEthernet, Docker) and APIPA (169.254.x.x) addresses.
 */
export async function GET() {
  const configuredUrl = process.env.NEXT_PUBLIC_PUBLIC_SCOREBOARD_URL || process.env.PUBLIC_SCOREBOARD_URL || '';
  const port = process.env.PORT || '3000';

  // 1. If an explicit public scoreboard URL is configured, report it directly
  if (configuredUrl && !configuredUrl.includes('localhost') && !configuredUrl.includes('127.0.0.1')) {
    const cleanConfigured = configuredUrl.replace(/\/+$/, '');
    return NextResponse.json({
      lanIp: cleanConfigured,
      port,
      lanOrigin: cleanConfigured,
      configuredUrl: cleanConfigured,
      isConfigured: true,
    });
  }

  const ifaces = os.networkInterfaces();
  const candidates: Array<{ ip: string; ifaceName: string; priority: number }> = [];

  for (const name of Object.keys(ifaces)) {
    const list = ifaces[name] || [];
    const lowerName = name.toLowerCase();

    // Skip virtual or loopback interfaces
    if (
      lowerName.includes('loopback') ||
      lowerName.includes('vethernet') ||
      lowerName.includes('wsl') ||
      lowerName.includes('docker') ||
      lowerName.includes('virtual') ||
      lowerName.includes('vmware') ||
      lowerName.includes('hyper-v')
    ) {
      continue;
    }

    for (const net of list) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('127.') && !net.address.startsWith('169.254.')) {
        let priority = 10;
        // Prioritize Wi-Fi and standard wireless/ethernet adapters
        if (lowerName.includes('wi-fi') || lowerName.includes('wifi') || lowerName.includes('wlan')) {
          priority = 100;
        } else if (lowerName.includes('ethernet') || lowerName.includes('eth') || lowerName.includes('en')) {
          priority = 80;
        }

        // Prioritize standard 192.168.x.x and 10.x.x.x home/office Wi-Fi subnets
        if (net.address.startsWith('192.168.')) {
          priority += 30;
        } else if (net.address.startsWith('10.')) {
          priority += 20;
        }

        candidates.push({ ip: net.address, ifaceName: name, priority });
      }
    }
  }

  // Sort highest priority candidate first
  candidates.sort((a, b) => b.priority - a.priority);

  const best = candidates[0];
  const lanIp = best ? best.ip : 'localhost';
  const lanOrigin = lanIp !== 'localhost' ? `http://${lanIp}:${port}` : `http://localhost:${port}`;

  return NextResponse.json({
    lanIp,
    port,
    lanOrigin,
    configuredUrl: '',
    isConfigured: false,
    interfaceName: best?.ifaceName || null,
  });
}

