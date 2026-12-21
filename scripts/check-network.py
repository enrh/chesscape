"""Reject a Compose subnet that overlaps an existing Docker network."""
import ipaddress
import json
import subprocess
import sys

candidate = ipaddress.ip_network(sys.argv[1])
ids = subprocess.check_output(['docker','network','ls','-q'], text=True).split()
for network in json.loads(subprocess.check_output(['docker','network','inspect',*ids])):
    for config in network['IPAM']['Config'] or []:
        subnet = config.get('Subnet')
        if subnet and candidate.overlaps(ipaddress.ip_network(subnet)):
            sys.exit('Subnet collision with '+network['Name'])
print('Docker subnet available', candidate)
