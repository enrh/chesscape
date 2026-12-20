# Distribution notices

Puzzle data is from the [Lichess puzzle database](https://database.lichess.org/#puzzles), released under CC0. This distribution uses the supplied 5,000-puzzle subset.

Red Hat Display and Source Code Pro are distributed under the SIL Open Font License. Their license texts accompany the font files in assets/fonts/. React, React DOM, Scheduler and chess.js license texts accompany this notice.

## Browser Stockfish

The engine and worker are the unmodified Lite single-threaded binaries from stockfish@19.0.2, distributed under GPLv3 (Stockfish-GPLv3.txt). Download the [complete matching modified Stockfish.js source](https://codeload.github.com/nmrugg/stockfish.js/tar.gz/6ab3d63f7fe06d609b113f1caff2eac039542843). It includes the port changes and build scripts. Copy nn-61e7af4bb97d.nnue from this directory into the extracted src/ directory. With Node and the Emscripten 6.0.9 environment active, install dependencies with npm install and run npm run build-single-lite in the extracted repository. The network is the original data extracted from the distributed binary.

## Native Stockfish

The private API uses Debian bookworm Stockfish 15.1-4. Its [source manifest](https://deb.debian.org/debian/pool/main/s/stockfish/stockfish_15.1-4.dsc), [original source and network](https://deb.debian.org/debian/pool/main/s/stockfish/stockfish_15.1.orig.tar.gz) and [Debian patches and build rules](https://deb.debian.org/debian/pool/main/s/stockfish/stockfish_15.1-4.debian.tar.xz) correspond to that package. Download all three into one directory, install its Debian build dependencies, extract with dpkg-source -x stockfish_15.1-4.dsc and run dpkg-buildpackage -b -uc -us inside the extracted directory.
