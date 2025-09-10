#!/usr/bin/env node

/**
 * Simple HTTP Server for Escrow Program Interface
 * 
 * This serves the web interface on localhost
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;

const server = http.createServer((req, res) => {
    let filePath = '.' + req.url;
    
    // Default to index.html
    if (filePath === './') {
        filePath = './web-interface.html';
    }
    
    const extname = String(path.extname(filePath)).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.wav': 'audio/wav',
        '.mp4': 'video/mp4',
        '.woff': 'application/font-woff',
        '.ttf': 'application/font-ttf',
        '.eot': 'application/vnd.ms-fontobject',
        '.otf': 'application/font-otf',
        '.wasm': 'application/wasm'
    };

    const contentType = mimeTypes[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end(`
                    <html>
                        <head><title>404 - Not Found</title></head>
                        <body>
                            <h1>404 - File Not Found</h1>
                            <p>The requested file was not found.</p>
                            <a href="/">Go to Escrow Interface</a>
                        </body>
                    </html>
                `);
            } else {
                res.writeHead(500);
                res.end('Server Error: ' + error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log('🎯 Escrow Program Interface Server');
    console.log('==================================');
    console.log(`🌐 Server running at: http://localhost:${PORT}`);
    console.log(`📋 Program ID: Dc14AQ1aku25R466XoJAy23viYC6r8npqNn7M9x777a2`);
    console.log();
    console.log('🔗 Quick Links:');
    console.log(`   Web Interface: http://localhost:${PORT}`);
    console.log('   Solana Explorer: https://explorer.solana.com/address/Dc14AQ1aku25R466XoJAy23viYC6r8npqNn7M9x777a2?cluster=devnet');
    console.log();
    console.log('📝 Instructions:');
    console.log('   1. Open http://localhost:3000 in your browser');
    console.log('   2. Use the interface to interact with your escrow program');
    console.log('   3. Generate test keypairs and try the functions');
    console.log();
    console.log('Press Ctrl+C to stop the server');
});

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down server...');
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});
