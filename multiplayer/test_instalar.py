import unittest
from instalar import locate, WS_TEST

BLOCK="""server {
    server_name sala-guerra.com www.sala-guerra.com;
    listen 443 ssl; # HTTPS
    root /var/www/marmota;
    location / { try_files $uri $uri/ =404; }
}
"""

class InstallTests(unittest.TestCase):
    def test_domain(self):
        other=BLOCK.replace('sala-guerra.com','outro.example')
        locations=list(locate(other+BLOCK))
        self.assertEqual(locations,[len(other)+8])
        self.assertFalse(list(locate(other)))
        self.assertFalse(list(locate(BLOCK.replace('443 ssl','80'))))
        self.assertFalse(list(locate(BLOCK.replace('marmota','outro'))))
        self.assertFalse(list(locate(BLOCK.replace('www.sala-guerra.com','outro.example'))))

    def test_existing_route(self):
        with self.assertRaises(RuntimeError):
            list(locate(BLOCK.replace('location /','location /multiplayer/')))

    def test_health_syntax(self):
        compile(WS_TEST,'check','exec')
