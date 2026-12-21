"""Inspect image metadata and decompressed layer contents in a docker save tar."""
import gzip
import sys
import tarfile

archive, sentinel = sys.argv[1:]
needle = sentinel.encode()
with tarfile.open(archive) as images:
    for member in images:
        if not member.isfile():
            continue
        stream = images.extractfile(member)
        if stream.peek(2)[:2] == b"\x1f\x8b":
            stream = gzip.GzipFile(fileobj=stream)
        tail = b""
        while chunk := stream.read(1024 * 1024):
            data = tail + chunk
            if needle in data:
                raise SystemExit("Sentinel in image archive")
            tail = data[-len(needle):]
print("All image records and layers passed")
