"""Prove the CLI cannot opt into paid moves through prefixes or defaults."""
import contextlib
import io
import sys
import unittest
from unittest.mock import patch

import qualify_juno


class ReleaseGuard(unittest.TestCase):
    def test_default_and_abbreviations_never_open_browser(self):
        with patch.object(qualify_juno,'browser_app') as browser:
            with patch.object(sys,'argv',['qualify_juno']), contextlib.redirect_stdout(io.StringIO()):
                qualify_juno.main()
            for flag in ('--a','--authorize','--live'):
                with (self.subTest(flag=flag), patch.object(sys,'argv',['qualify_juno',flag]),
                      contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as exc):
                    qualify_juno.main()
                self.assertEqual(exc.exception.code,2)
            browser.assert_not_called()
