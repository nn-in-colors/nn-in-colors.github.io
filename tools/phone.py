"""Local-only HTTPS preview for a trusted home network. Never serve the project root."""
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address, ip_network
from pathlib import Path
import socket
import ssl
import sys
import tempfile
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
if not (dist / 'book/meta.json').is_file():
    sys.exit('Сначала npm.cmd run build')
home = [ip_network(s) for s in ('192.168.0.0/16','10.0.0.0/8','172.16.0.0/12')]
addresses = [a for a in socket.gethostbyname_ex(socket.gethostname())[2]
             if any(ip_address(a) in net for net in home)]
if '--check' in sys.argv:
    host = '127.0.0.1'
elif len(addresses) == 1:
    host = addresses[0]
else:
    print('IPv4:', ', '.join(addresses))
    host = input('IPv4 компьютера в домашней сети: ').strip()
    if host not in addresses:
        sys.exit('Выберите локальный IPv4 из списка')

def issue():
    now = datetime.now(timezone.utc)
    ca_key = ec.generate_private_key(ec.SECP256R1())
    key = ec.generate_private_key(ec.SECP256R1())
    def name(label):
        return x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,label)])
    issuer = name('NN Preview ' + now.strftime('%H%M%S UTC'))
    def cert(subject, private, ca):
        obj = (x509.CertificateBuilder().subject_name(subject).issuer_name(issuer)
            .public_key(private.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now-timedelta(minutes=5)).not_valid_after(now+timedelta(hours=6))
            .add_extension(x509.BasicConstraints(ca,0 if ca else None),True)
            .add_extension(x509.KeyUsage(True,False,False,False,False,ca,ca,False,False),True)
            .add_extension(x509.SubjectKeyIdentifier.from_public_key(private.public_key()),False))
        if not ca:
            obj = (obj.add_extension(x509.SubjectAlternativeName([x509.IPAddress(ip_address(host))]),False)
                .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()),False)
                .add_extension(x509.ExtendedKeyUsage([x509.ExtendedKeyUsageOID.SERVER_AUTH]),False))
        return obj.sign(ca_key,hashes.SHA256())
    authority = cert(issuer,ca_key,True)
    server_cert = cert(name(host),key,False)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    with tempfile.TemporaryDirectory(dir=root / 'private') as folder:
        pem = Path(folder)/'preview.pem'
        pem.write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption()) + server_cert.public_bytes(serialization.Encoding.PEM))
        ctx.load_cert_chain(pem)
    return ctx, authority

class Static(SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(dist) or (path.is_dir() and path != dist):
            self.send_error(404)
            return
        return super().send_head()

context, authority = issue()
with ThreadingHTTPServer((host,8443),partial(Static,directory=str(dist))) as server:
    server.socket=context.wrap_socket(server.socket,server_side=True)
    if '--check' in sys.argv:
        import threading, urllib.request
        threading.Thread(target=server.handle_request,daemon=True).start()
        trust=ssl.create_default_context(cadata=authority.public_bytes(serialization.Encoding.DER))
        with urllib.request.urlopen('https://127.0.0.1:8443/',context=trust,timeout=5) as response:
            assert response.read()==(dist/'index.html').read_bytes()
        print('HTTPS OK')
    else:
        path=root/'private/NN-Preview.cer'
        path.write_bytes(authority.public_bytes(serialization.Encoding.DER))
        print('Сертификат на 6 часов:',path)
        print('SHA-256:',authority.fingerprint(hashes.SHA256()).hex(':').upper())
        print('Safari: https://'+host+':8443/  |  Ctrl+C для остановки')
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            path.unlink(missing_ok=True)
