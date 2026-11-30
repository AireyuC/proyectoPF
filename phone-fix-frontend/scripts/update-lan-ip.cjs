// scripts/update-lan-ip.cjs
const os = require('os');
const fs = require('fs');
const path = require('path');

function getLanInterfaces() {
  const interfaces = os.networkInterfaces();
  const results = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        const isWifi = /wi-?fi|wlan|inal[aá]mbric/i.test(name);
        const isVirtual = /vbox|virtual|vethernet|docker|hyper-v|wsl|loopback/i.test(name);
        results.push({
          name: isWifi ? `${name} (Recomendado)` : name,
          ip: addr.address,
          isWifi,
          isVirtual,
        });
      }
    }
  }

  // Ordenar priorizando interfaces Wi-Fi físicas reales sobre adaptadores virtuales
  results.sort((a, b) => {
    if (a.isWifi && !b.isWifi) return -1;
    if (!a.isWifi && b.isWifi) return 1;
    if (!a.isVirtual && b.isVirtual) return -1;
    if (a.isVirtual && !b.isVirtual) return 1;
    return 0;
  });

  return results;
}

function updateNetworkConfig() {
  const ips = getLanInterfaces();
  const primaryIp = ips.length > 0 ? ips[0].ip : '127.0.0.1';

  const config = {
    lanIp: primaryIp,
    port: 5173,
    updatedAt: new Date().toISOString(),
    availableIps: ips.map(item => ({
      name: item.name,
      ip: item.ip,
      isWifi: item.isWifi,
    })),
  };

  const targetPath = path.resolve(__dirname, '..', 'public', 'network-config.json');
  fs.writeFileSync(targetPath, JSON.stringify(config, null, 2), 'utf-8');
  console.log(`[PhoneFix] IP de red local detectada para móviles: ${primaryIp}`);
  console.log(`[PhoneFix] Archivo actualizado: ${targetPath}`);
}

updateNetworkConfig();
