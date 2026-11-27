export default function init(express, bodyParser, createReadStream, crypto, http) {
  const app = express();
  const login = '264190';

  app.enable('strict routing');

  app.use((req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,OPTIONS,DELETE');
    res.set('Access-Control-Allow-Headers', 'Content-Type,Accept,ngrok-skip-browser-warning');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }

    if (req.path !== '/' && !req.path.endsWith('/')) {
      const index = req.originalUrl.indexOf('?');
      const query = index === -1 ? '' : req.originalUrl.slice(index);
      return res.redirect(308, `${req.path}/${query}`);
    }

    next();
  });

  app.use(bodyParser.urlencoded({ extended: false }));

  app.get('/login/', (req, res) => {
    res.type('text/plain').send(login);
  });

  app.get('/code/', (req, res) => {
    const path = decodeURIComponent(
      import.meta.url.substring(process.platform === 'win32' ? 8 : 7)
    );

    res.type('text/plain');

    createReadStream(path)
      .on('error', () => {
        if (!res.headersSent) {
          res.status(500).send('File read error');
        } else {
          res.end();
        }
      })
      .pipe(res);
  });

  app.get('/sha1/:input/', (req, res) => {
    const hash = crypto
      .createHash('sha1')
      .update(req.params.input)
      .digest('hex');

    res.type('text/plain').send(hash);
  });

  const handleRequest = (req, res) => {
    const addr = req.method === 'POST'
      ? req.body?.addr ?? req.query.addr
      : req.query.addr;

    if (typeof addr !== 'string') {
      return res.status(400).type('text/plain').send('Invalid address');
    }

    let target;

    try {
      target = new URL(addr);
    } catch {
      return res.status(400).type('text/plain').send('Invalid URL');
    }

    if (target.protocol !== 'http:') {
      return res.status(400).type('text/plain').send('HTTP only');
    }

    const host = target.hostname.toLowerCase();

    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return res.status(400).type('text/plain').send('Address not allowed');
    }

    const upstream = http.get(target, response => {
      res.status(response.statusCode || 502);
      res.type('text/plain');
      response.pipe(res);

      response.on('error', () => {
        res.end();
      });
    });

    upstream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).type('text/plain').send('Upstream error');
      } else {
        res.end();
      }
    });
  };

  app.get('/req/', handleRequest);
  app.post('/req/', handleRequest);

  app.all('/{*any}', (req, res) => {
    res.type('text/plain').send(login);
  });

  return app;
}
