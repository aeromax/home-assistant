// Send one HA WebSocket command and print the result as JSON.
// usage: node --env-file=../.env ha.mjs '{"type":"lovelace/dashboards/list"}'
const msg = JSON.parse(process.argv[2]);
const ws = new WebSocket(process.env.HA_URL.replace(/^http/, 'ws') + '/api/websocket');

ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: process.env.HA_TOKEN }));
  else if (m.type === 'auth_invalid') { console.error('auth failed:', m.message); process.exit(1); }
  else if (m.type === 'auth_ok') ws.send(JSON.stringify({ id: 1, ...msg }));
  else if (m.id === 1) {
    if (!m.success) { console.error(JSON.stringify(m.error)); process.exit(1); }
    console.log(JSON.stringify(m.result, null, 2));
    ws.close();
  }
};
ws.onerror = (e) => { console.error(e.message ?? e); process.exit(1); };
