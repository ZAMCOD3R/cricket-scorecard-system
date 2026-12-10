import { Controller, Get, Headers, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getRoot(@Headers('accept') accept?: string, @Res({ passthrough: true }) res?: Response) {
    if (accept && accept.includes('text/html') && res) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cricket Scorecard System - API</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(circle at 50% 20%, #0f172a 0%, #020617 100%);
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 1.5rem;
    }
    .card {
      background: rgba(30, 41, 59, 0.7);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(51, 65, 85, 0.8);
      border-radius: 16px;
      padding: 2.5rem;
      max-width: 560px;
      width: 100%;
      box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.7);
      text-align: center;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      background: rgba(16, 185, 129, 0.15);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.3);
      border-radius: 9999px;
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 1.25rem;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 10px #10b981;
    }
    h1 {
      font-size: 1.75rem;
      font-weight: 700;
      color: #f1f5f9;
      margin-bottom: 0.75rem;
    }
    p {
      color: #94a3b8;
      font-size: 0.975rem;
      line-height: 1.6;
      margin-bottom: 1.75rem;
    }
    .btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: #ffffff;
      padding: 14px 28px;
      border-radius: 10px;
      text-decoration: none;
      font-weight: 600;
      font-size: 1.05rem;
      box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.4);
      transition: all 0.2s ease;
    }
    .btn-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 15px 30px -5px rgba(16, 185, 129, 0.5);
    }
    .api-info {
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid rgba(51, 65, 85, 0.6);
      font-size: 0.875rem;
      color: #64748b;
      text-align: left;
    }
    .api-info strong { color: #cbd5e1; }
    .api-info a { color: #38bdf8; text-decoration: none; }
    .api-info a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge"><span class="dot"></span> Backend API Online</div>
    <h1>🏏 Cricket Scorecard System</h1>
    <p>You have reached the backend API service (port 3001). To use the interactive scorecard, tournament dashboard, and live scoring UI, open the web app:</p>
    <a href="http://localhost:3000" class="btn-primary">
      Open Cricket Scorecard App →
    </a>
    <div class="api-info">
      <div><strong>Health Endpoint:</strong> <a href="/api/v1/health">/api/v1/health</a></div>
      <div style="margin-top: 4px;"><strong>API Prefix:</strong> <code>/api/v1</code></div>
    </div>
  </div>
</body>
</html>`;
    }

    return {
      name: 'Cricket Scorecard System API',
      status: 'online',
      version: '0.1.0',
      frontendUrl: 'http://localhost:3000',
      health: '/api/v1/health',
    };
  }

  @Get('health')
  getHealth() {
    return this.appService.getHealth();
  }
}
