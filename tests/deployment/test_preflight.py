"""Verify restart readiness on reusable TCP ports and real listener conflicts."""
import errno
import socket
import unittest

from preflight import CheckFailed, check_port


class PortCheckTests(unittest.TestCase):
    def test_listener_then_time_wait(self):
        with socket.socket() as server:
            server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            server.bind(("127.0.0.1", 0))
            server.listen(1)
            address = server.getsockname()
            with self.assertRaises(CheckFailed):
                check_port("frontend", address[1], "")
            with socket.create_connection(address, timeout=2) as client:
                accepted, _ = server.accept()
                with accepted:
                    accepted.shutdown(socket.SHUT_WR)
                    self.assertEqual(client.recv(1), b"")
        with socket.socket() as plain, self.assertRaises(OSError) as caught:
            plain.bind(address)
        self.assertEqual(caught.exception.errno, errno.EADDRINUSE)
        check_port("frontend", address[1], "")
