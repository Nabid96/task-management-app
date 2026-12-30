import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const port = 8001;
const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

const mimeTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8'
};

function resolveRequestPath(urlPath) {
    const decodedPath = decodeURIComponent((urlPath || '/').split('?')[0]);
    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const resolvedPath = resolve(projectRoot, normalize(relativePath));

    if (resolvedPath !== projectRoot && !resolvedPath.startsWith(projectRoot + sep)) {
        return null;
    }

    return resolvedPath;
}

const server = createServer((request, response) => {
    const filePath = resolveRequestPath(request.url);

    if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
        response.writeHead(404, {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Length': Buffer.byteLength('Not found')
        });
        response.end('Not found');
        return;
    }

    const fileStats = statSync(filePath);
    const stream = createReadStream(filePath);

    response.writeHead(200, {
        'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream',
        'Content-Length': fileStats.size,
        'Cache-Control': 'no-store'
    });

    stream.on('error', () => {
        if (!response.headersSent) {
            response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        response.end('Unable to read the requested file');
    });

    stream.pipe(response);
});

server.listen(port, host, () => {
    console.log('TaskFlow Playwright server listening on http://' + host + ':' + port);
});

function shutDown() {
    server.close(() => {
        process.exit(0);
    });
}

process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
