"""Render synthetic provider settings. No provider client or real keys are used."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ProviderSelection(unittest.TestCase):
    def test_exported_selected_key_only(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in ('compose.yaml','deploy/openai.yaml','deploy/anthropic.yaml','scripts/compose.sh'):
                target = root/name
                target.parent.mkdir(exist_ok=True)
                shutil.copyfile(ROOT/name,target)
            (root/'.env').write_text('OPENAI_API_KEY=dotenv-marker\nANTHROPIC_API_KEY=dotenv-marker\n')
            for provider, selected, other in [('openai','OPENAI_API_KEY','ANTHROPIC_API_KEY'),
                                               ('anthropic','ANTHROPIC_API_KEY','OPENAI_API_KEY')]:
                base = dict(PATH=os.environ['PATH'],HOME=os.environ['HOME'],WEB_PORT='12121',API_PORT='12122',
                            COMPOSE_PROJECT_NAME='sentinel-test', CHESSCAPE_MODEL=provider+':sample')
                for explicit in (True,False):
                    env = base | {other:'wrong-marker'}
                    if explicit:
                        env[selected] = 'selected-marker'
                    output = subprocess.check_output(['sh','scripts/compose.sh','config','--format','json'],
                                                     cwd=root,env=env,text=True)
                    api = json.loads(output)['services']['api']['environment']
                    self.assertEqual(api.get(selected),'selected-marker' if explicit else None)
                    self.assertNotIn(other,api)
                    self.assertNotIn('dotenv-marker',output)
                for selection in (other,'PATH'):
                    result = subprocess.run(['sh','scripts/compose.sh','config'],cwd=root,
                                            env=base|{'CHESSCAPE_KEY_NAME':selection},capture_output=True)
                    self.assertNotEqual(result.returncode,0)


class DockerContext(unittest.TestCase):
    def test_classic_builder_context_uses_only_selected_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copyfile(ROOT/'.dockerignore',root/'.dockerignore')
            included = ['web/modes/open/index.js','docs/design/assets/agents/pip-body.png',
                        '.scratch/engine-cache/stockfish-source.tar.gz','prototypes/agent-play/api.py']
            excluded = ['web/.env','.aws/credentials','.scratch/runs/example/probe.bin',
                        'docs/design/extra.html','docs/design/assets/extra.svg','chesscape/config.json']
            for name in included+excluded:
                target = root/name
                target.parent.mkdir(exist_ok=True,parents=True)
                target.write_text('synthetic')
            script = 'FROM nginx:1.28.0-alpine\nCOPY . /probe/\nRUN '+ ' && '.join(
                [f'test -f /probe/{name}' for name in included]+
                [f'test ! -e /probe/{name}' for name in excluded])+'\n'
            image = subprocess.check_output(['docker','build','--network=none','--quiet','-f','-',temp],
                                            input=script,env=os.environ|{'DOCKER_BUILDKIT':'0'},text=True).strip()
            subprocess.run(['docker','image','rm',image],check=True,stdout=subprocess.DEVNULL)
