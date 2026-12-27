// DevToolsActivePort is written in two parts. Windows may give the new
// browser the old TCP port, so identify the instance by its WebSocket path.
export function freshEndpoint(marker, previous) {
  const [port, path] = marker.split(/\r?\n/)
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535 ||
      !/^\/devtools\/browser\/[a-f0-9-]{36}$/i.test(path)) return
  if (previous?.endsWith(path)) return
  return 'ws://127.0.0.1:' + port + path
}
