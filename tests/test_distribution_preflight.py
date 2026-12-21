import json
import os
import socket
import unittest
from unittest.mock import patch

import preflight


def port(published, target, **options):
    return dict(host_ip='127.0.0.1', protocol='tcp', target=target,
                published=str(published)) | options


class DeploymentPreflight(unittest.TestCase):
    def check(self, services, compose_file="compose.yaml"):
        rendered = json.dumps(dict(name='example', services=services))
        with patch.dict(os.environ, COMPOSE_FILE=compose_file), patch('preflight.check_port'), \
                patch('preflight.command', side_effect=['yes','yes','[]','','','',rendered]):
            preflight.check_compose('example', 10080, 18000)

    def test_mappings(self):
        web, api = port(10080, 80), port(18000, 8000)
        self.check({'web':{'ports':[web]}, 'api':{'ports':[api]}})
        self.check({'api':{}, 'smoke':{}}, 'prototypes/agent-play/compose.yaml')
        with self.assertRaises(preflight.CheckFailed):
            self.check({'api':{}, 'smoke':{}})
        for web_ports, api_ports in [
                ([], []), ([web], []), ([web,web], [api]), ([api], [web]),
                ([web], [api,port(18001,8001)]), ([port(10080,81)], [api]),
                ([web], [port(18000,8000,protocol='udp')]),
                ([web], [port(18000,8000,host_ip='0.0.0.0')])]:
            with self.subTest(web=web_ports, api=api_ports), self.assertRaises(preflight.CheckFailed):
                self.check({'web':{'ports':web_ports}, 'api':{'ports':api_ports}})

    def test_active_listener_conflict(self):
        with socket.socket() as listener:
            listener.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
            listener.bind(('127.0.0.1',0))
            listener.listen(1)
            with self.assertRaises(preflight.CheckFailed):
                preflight.check_port(listener.getsockname()[1])

    def test_before_compose_file(self):
        with patch.dict(os.environ, COMPOSE_FILE=''), patch('preflight.Path.is_file',return_value=False), \
                patch('preflight.check_port'), patch('preflight.command',side_effect=['yes','yes','[]','','','']):
            preflight.check_compose('example', 10080, 18000)
