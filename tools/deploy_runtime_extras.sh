#!/bin/bash

# Idle Station：补齐上游 deploy 脚本漏掉的运行时磁盘资源。
#
# rust-g / BYOND 运行时有一些读取是直接按字符串路径访问磁盘的，不经过 .rsc：
#   - IconForge（GAGS 生成、batched spritesheet）按路径读取 DMI；
#   - SSsounds 的音长查询（play_ambience 等）按路径读取音频；
#   - file2text / rustg_file_read 读取 HTML、JSON 等数据文件。
# 上游 tools/deploy.sh 和 modular_*/tools/deploy_*.sh 只复制固定目录，模块内
# 其它位置的 DMI、音频和数据文件不会进入发布包。这里按"资产所在位置"补齐，
# 而不是只列当前已报错的几个文件；上游已经复制过的文件重复复制没有副作用。
#
# pack 工作流会另行镜像所有名为 sound/ 的目录；本脚本负责其余音频。
# tools/ 下的示例资源不是运行时资源，不复制。

set -u

target="$1"

copy_assets() {
	while IFS= read -r -d '' file; do
		mkdir -p "$target/$(dirname "$file")"
		cp "$file" "$target/$file"
	done
}

# DMI：上游只覆盖各模块的 icons/ 等目录，模块代码树里的 DMI 会漏掉。
# modular_tianguan 和 modular_zh 不受上游模块 deploy 脚本管理，整个模块都补。
find modular_tianguan modular_zh -type f -name '*.dmi' -print0 | copy_assets

find modular_zubbers -type f -name '*.dmi' \
	-not -path 'modular_zubbers/icons/*' \
	-not -path 'modular_zubbers/master_files/icons/*' \
	-print0 | copy_assets

find modular_zzplurt -type f -name '*.dmi' \
	-not -path 'modular_zzplurt/icons/*' \
	-print0 | copy_assets

# modular_skyrat/modules 下的 icons/ 和 aesthetics/ 由 deploy_bubber.sh 负责。
find modular_skyrat -type f -name '*.dmi' \
	-not -path '*/icons/*' \
	-not -path 'modular_skyrat/modules/aesthetics/*' \
	-print0 | copy_assets

# 运行时数据：modular_zh 的 IME 捕获页、新手地区表和字体；tianguan 未来若有
# GAGS JSON 等数据也一并带上（当前这两个模块内没有其它运行时数据文件）。
find modular_zh modular_tianguan -type f \
	\( -name '*.json' -o -name '*.html' -o -name '*.js' -o -name '*.css' \
	   -o -name '*.ttf' -o -name '*.woff2' \) \
	-print0 | copy_assets

# 音频：pack 已镜像 sound/ 目录，但模块里的 sounds/ 和散落音频仍会缺失；
# 其中 ambientsounds 列表会被 SSsounds.get_sound_length 按磁盘路径读取。
find modular_tianguan modular_zh modular_zubbers modular_zzplurt modular_skyrat goon \
	-type f \( -name '*.ogg' -o -name '*.wav' -o -name '*.mp3' -o -name '*.flac' -o -name '*.wma' \) \
	-not -path '*/sound/*' \
	-print0 | copy_assets
