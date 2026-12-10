'use client';

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface QrModalProps {
  isOpen: boolean;
  onClose: () => void;
  publicToken: string;
  matchTitle?: string;
}

// Module-level cache for detected LAN origin so subsequent modal openings are instant
let cachedLanOrigin: string | null = null;
let cachedHostPort: string | null = null;

export function QrModal({ isOpen, onClose, publicToken, matchTitle }: QrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [customHost, setCustomHost] = useState<string>(() => cachedHostPort || '');
  const [detectedLanOrigin, setDetectedLanOrigin] = useState<string>(() => cachedLanOrigin || '');
  const [isResolvingNetwork, setIsResolvingNetwork] = useState<boolean>(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  // Check if browser is currently on localhost
  const isClientLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '0.0.0.0');

  // Explicit env public URL (if configured and not localhost)
  const envPublicScoreboardUrl = (() => {
    const candidate =
      process.env.NEXT_PUBLIC_PUBLIC_SCOREBOARD_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      '';
    if (candidate && !candidate.includes('localhost') && !candidate.includes('127.0.0.1')) {
      return candidate.replace(/\/+$/, '');
    }
    return '';
  })();

  // 1. Resolve network address whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    // If already have an explicit env public URL, no network resolution needed
    if (envPublicScoreboardUrl) {
      return;
    }

    // If current window is already accessed via LAN IP or public domain (not localhost)
    if (typeof window !== 'undefined' && !isClientLocalhost) {
      return;
    }

    // If we already cached the LAN IP, use it immediately
    if (cachedLanOrigin && cachedHostPort) {
      setDetectedLanOrigin(cachedLanOrigin);
      if (!customHost) setCustomHost(cachedHostPort);
      return;
    }

    // Otherwise, fetch detected LAN IP from server
    let cancelled = false;
    setIsResolvingNetwork(true);
    setResolveError(null);

    fetch('/api/network-ip')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { lanIp?: string; port?: string; lanOrigin?: string } | null) => {
        if (cancelled) return;
        if (data?.lanIp && data.lanIp !== 'localhost') {
          const hostWithPort = `${data.lanIp}:${data.port || '3000'}`;
          const origin = data.lanOrigin || `http://${hostWithPort}`;
          cachedLanOrigin = origin;
          cachedHostPort = hostWithPort;
          setDetectedLanOrigin(origin);
          setCustomHost((prev) => (prev ? prev : hostWithPort));
        } else {
          setResolveError('No active local Wi-Fi IP found. Please specify your host IP or tunnel URL.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolveError('Could not auto-detect Wi-Fi IP. Please enter host manually.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolvingNetwork(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, envPublicScoreboardUrl, isClientLocalhost, customHost]);

  // Compute effective origin strictly:
  // 1. User manual input (customHost) takes highest priority
  // 2. Configured public URL via NEXT_PUBLIC_PUBLIC_SCOREBOARD_URL
  // 3. Current window origin if accessed via non-localhost (e.g. mobile or remote domain)
  // 4. Detected LAN IP origin (e.g. http://192.168.31.13:3000)
  // 5. If STILL localhost, DO NOT generate a mobile QR! Mark as unresolved so mobile never gets localhost.
  const effectiveOrigin = (() => {
    if (customHost.trim()) {
      const val = customHost.trim();
      return val.startsWith('http://') || val.startsWith('https://')
        ? val.replace(/\/+$/, '')
        : `http://${val.replace(/\/+$/, '')}`;
    }

    if (envPublicScoreboardUrl) {
      return envPublicScoreboardUrl;
    }

    if (typeof window !== 'undefined' && !isClientLocalhost) {
      return window.location.origin.replace(/\/+$/, '');
    }

    if (detectedLanOrigin) {
      return detectedLanOrigin.replace(/\/+$/, '');
    }

    return '';
  })();

  const isLocalhostEncoded =
    effectiveOrigin.includes('localhost') ||
    effectiveOrigin.includes('127.0.0.1') ||
    effectiveOrigin.includes('0.0.0.0');

  // NEVER generate a mobile-facing QR code containing localhost
  const safeLiveUrl =
    effectiveOrigin && !isLocalhostEncoded && publicToken
      ? `${effectiveOrigin}/live/${publicToken}`
      : '';

  // Generate QR code data URL whenever the safeLiveUrl changes
  useEffect(() => {
    let active = true;

    if (safeLiveUrl && isOpen) {
      QRCode.toDataURL(safeLiveUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      })
        .then((dataUrl) => {
          if (active) setQrDataUrl(dataUrl);
        })
        .catch(() => {
          if (active) setQrDataUrl('');
        });
    } else {
      setQrDataUrl('');
    }

    return () => {
      active = false;
    };
  }, [safeLiveUrl, isOpen]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    const urlToCopy = safeLiveUrl || (publicToken && typeof window !== 'undefined' ? `${window.location.origin}/live/${publicToken}` : '');
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm sm:max-w-md mt-2 sm:mt-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200">
        <Card className="border border-blue-900/40 bg-slate-900 text-white shadow-2xl rounded-2xl sm:rounded-3xl overflow-hidden">
          <div className="p-6 text-center">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white tracking-tight">Public Live Scoreboard QR</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 uppercase tracking-wider">
                    Mobile Ready
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{matchTitle || 'Spectator Live Match View'}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition active:scale-95 cursor-pointer"
                title="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* QR Code Container */}
            <div className="my-5 flex flex-col items-center justify-center">
              <div className="p-3 bg-white rounded-2xl shadow-xl border-4 border-slate-800 inline-block min-w-[248px] min-h-[248px] flex items-center justify-center">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt={`QR Code for live match ${publicToken}`}
                    className="w-56 h-56 rounded-lg block"
                  />
                ) : isResolvingNetwork ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center text-slate-600 text-xs font-medium space-y-2">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span>Detecting Wi-Fi LAN IP...</span>
                  </div>
                ) : (
                  <div className="w-56 h-56 p-4 flex flex-col items-center justify-center text-slate-700 text-xs text-center space-y-2">
                    <svg className="w-8 h-8 text-amber-500 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="font-semibold text-slate-800">LAN Host Required</p>
                    <p className="text-[11px] text-slate-500">
                      Cannot encode &quot;localhost&quot; for phone scanning. Enter your computer&apos;s LAN IP below.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-3 font-medium flex items-center gap-1.5 justify-center">
                <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                Scan with smartphone camera to view live scores
              </p>
            </div>

            {/* Network Details & Custom Host Input */}
            <div className="space-y-3">
              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-left space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-medium">Reachable Scoreboard Host:</span>
                  {safeLiveUrl ? (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Active
                    </span>
                  ) : (
                    <span className="text-amber-400 font-semibold">Config Required</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. 192.168.31.13:3000 or mydomain.com"
                    value={customHost}
                    onChange={(e) => setCustomHost(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 font-mono outline-hidden focus:border-blue-500 transition"
                  />
                  {detectedLanOrigin && (
                    <button
                      type="button"
                      onClick={() => {
                        const host = detectedLanOrigin.replace(/^https?:\/\//, '');
                        setCustomHost(host);
                      }}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-[11px] font-medium transition cursor-pointer"
                      title="Use detected LAN IP"
                    >
                      Reset IP
                    </button>
                  )}
                </div>

                {/* Helpful Network Context Notice */}
                <div className="pt-1 border-t border-slate-800/80 text-[11px] leading-relaxed text-slate-400 space-y-1.5">
                  <p>
                    <strong className="text-slate-300">Same Wi-Fi:</strong> Phone and PC must be on the same network to reach{' '}
                    <code className="text-blue-300 font-mono text-[10px]">{effectiveOrigin || 'LAN IP'}</code>.
                  </p>
                  <p className="text-[10px] text-amber-300/90 leading-tight">
                    💡 If phone shows &ldquo;Unreachable&rdquo;: Windows Wi-Fi network profile must be set to <strong>Private</strong> in Settings, or run <code className="bg-slate-800 px-1 py-0.5 rounded text-slate-200">allow-firewall.bat</code> as admin.
                  </p>
                  <p className="text-[10px] text-slate-500">
                    <strong className="text-slate-400">Mobile Data / Remote:</strong> Configure{' '}
                    <code className="text-blue-400 font-mono text-[10px]">NEXT_PUBLIC_PUBLIC_SCOREBOARD_URL</code> in{' '}
                    <code className="text-slate-400 font-mono text-[10px]">.env.local</code> or run <code className="text-blue-400 font-mono text-[10px]">npm run tunnel</code>.
                  </p>
                </div>
              </div>

              {/* Resolved Live URL Display & Copy */}
              <div className="flex items-center space-x-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-xs">
                <input
                  type="text"
                  readOnly
                  value={safeLiveUrl || (publicToken ? `(Waiting for host...) /live/${publicToken}` : '')}
                  className="bg-transparent text-slate-300 font-mono text-xs flex-1 outline-hidden select-all truncate"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!safeLiveUrl}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none active:scale-95 text-white font-semibold rounded-lg text-xs transition flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {safeLiveUrl ? (
                  <a
                    href={safeLiveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center px-4 py-2.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-semibold rounded-xl text-xs transition shadow-xs cursor-pointer"
                  >
                    Open Live View ↗
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="flex items-center justify-center px-4 py-2.5 bg-slate-800 text-slate-500 font-semibold rounded-xl text-xs"
                  >
                    Host Needed
                  </button>
                )}
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs py-2.5 rounded-xl cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
