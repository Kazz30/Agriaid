const http = require('http');

const doRequest = (options, body = null) => new Promise((resolve, reject) => {
  const req = http.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: data }));
  });
  req.on('error', reject);
  if (body) req.write(body);
  req.end();
});

(async () => {
  try {
    const loginData = JSON.stringify({ email: 'main.admin@agriaid.com', password: 'admin123' });
    let r = await doRequest({ method: 'POST', hostname: 'localhost', port: 3000, path: '/api/auth/login', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginData) } }, loginData);
    console.log('login', r.status, r.body);
    const resp = JSON.parse(r.body);
    const token = resp.token;
    if (!token) {
      console.error('No token returned for superadmin login');
      return;
    }

    const createData = JSON.stringify({ role: 'admin', name: 'MAO Test', email: 'mao.test@agriaid.com', password: 'mao123', phone: '09170000000', address: 'Test Office' });
    r = await doRequest({ method: 'POST', hostname: 'localhost', port: 3000, path: '/api/users', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(createData), 'Authorization': 'Bearer ' + token } }, createData);
    console.log('create', r.status, r.body);

    const loginMAO = JSON.stringify({ email: 'mao.test@agriaid.com', password: 'mao123' });
    r = await doRequest({ method: 'POST', hostname: 'localhost', port: 3000, path: '/api/auth/login', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginMAO) } }, loginMAO);
    console.log('mao login', r.status, r.body);
  } catch (error) {
    console.error('error', error);
  }
})();