#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODEL_DIR="$ROOT/android/app/src/main/assets/models"
mkdir -p "$MODEL_DIR"
wget -q --show-progress 'https://huggingface.co/litert-community/Qwen2-0.5B-Instruct/resolve/main/Qwen2_0.5B_Instruct.litertlm' -O "$MODEL_DIR/Qwen2_0.5B_Instruct.litertlm"
ls -lh "$MODEL_DIR/Qwen2_0.5B_Instruct.litertlm"
