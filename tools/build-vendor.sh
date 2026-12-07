#!/bin/sh
# Rebuilds js/vendor/firebase.js (the bundled Firebase code). Only needed if you upgrade Firebase.
cd "$(dirname "$0")" && npm install && npx esbuild firebase-entry.js --bundle --format=esm --minify --legal-comments=none --outfile=../js/vendor/firebase.js
