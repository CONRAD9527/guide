#!/usr/bin/env bash
set -e

PKG_NAME="interview-assistant-v1.0.0"

echo "正在校验必要插件文件..."
for f in manifest.json harness-bridge.js index.html; do
  if [ ! -f "$f" ]; then
    echo "错误：缺少必要文件 $f"
    exit 1
  fi
done

rm -f "${PKG_NAME}.zip" "${PKG_NAME}.dshp"
zip -r "${PKG_NAME}.zip" manifest.json harness-bridge.js index.html
cp "${PKG_NAME}.zip" "${PKG_NAME}.dshp"

echo "✅ 打包完成！生成安装包："
echo "   - ${PKG_NAME}.zip (通用压缩包格式)"
echo "   - ${PKG_NAME}.dshp (DeepSeek Harness 插件包格式)"