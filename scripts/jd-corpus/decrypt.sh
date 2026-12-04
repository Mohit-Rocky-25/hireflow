#!/usr/bin/env bash
# Decrypts the corpus committed by the "Collect JD Corpus" workflow.
# Usage: scripts/jd-corpus/decrypt.sh <private-key.pem> <dir-with-corpus.jsonl.gz.enc-and-key.bin.enc> <out.jsonl>
set -euo pipefail
PRIV="$1"; DIR="$2"; OUT="$3"
KEY="$(openssl pkeyutl -decrypt -inkey "$PRIV" -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in "$DIR/key.bin.enc")"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$DIR/corpus.jsonl.gz.enc" -pass "pass:${KEY}" | gunzip > "$OUT"
echo "Decrypted $(wc -l < "$OUT") records to $OUT"
