<h1 align="center"><img src="docs/banner.svg" width="100%" alt="CardPort — A cleaner address book for your next phone"></h1>

[![CI](https://github.com/cswanghan/CardPort/actions/workflows/ci.yml/badge.svg)](https://github.com/cswanghan/CardPort/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-123f38)](LICENSE)
[English](README.en.md)

**换手机前，先检查通讯录里哪些联系人能带走。** CardPort 在本机读取 iPhone 或 Android 导出的 VCF，解码旧版中文姓名，标记共用号码和邮箱，并把能转换的名片写入新的 UTF-8 vCard 3.0 文件。

两位同事可能共用一个前台号码。CardPort 会标出两条记录供你核对，分别保留两个人。无法可靠转换的名片会留在原文件中，并在报告中标明原因。

[下载源码 ZIP（含离线版）](https://github.com/cswanghan/CardPort/archive/refs/heads/main.zip) · [查看六条虚构样例](examples/contacts.vcf) · [命令行用法](#命令行)

## 用示例试一次

解压 ZIP，用浏览器打开根目录的 **`CardPort.html`**，点击「用 6 条示例试试」。无需安装软件或提交通讯录。

- **5 条可导出**。第 1 条的姓名从旧版 Quoted-Printable 编码解出为「林晓雨」。
- **2 条共用信息**。第 2、3 条的号码写法不同，去掉空格、括号和连字符后相同。这两条已包含在可导出的 5 条中。
- **1 条已隔离**。第 6 条是暂不支持的 vCard 4.0。检查报告保留它的序号和失败原因。

<details>
<summary>查看实际界面 · 按「共用信息」筛选</summary>

![CardPort 显示两位共用办公电话的虚构联系人，导出按钮仍显示 5 位](docs/review-zh-Hans.png)

</details>

## 从旧手机到新手机

1. **导出并备份原件。** 在 [iPhone 通讯录](https://support.apple.com/guide/iphone/iph075ddebf2/ios)中长按列表并导出所需字段，或从 [Android 版 Google 通讯录](https://support.google.com/contacts/answer/7199294?co=GENIE.Platform%3DAndroid&hl=en)导出 VCF。
2. **选择目标设备。** 在 CardPort 中选「iPhone / iCloud」或「Android」，选择一个文件或将它拖入页面。若头像过大或不支持，可取消「保留内嵌头像」，对同一原件重新检查。
3. **核对提醒和隔离项。** 可搜索姓名、号码或邮箱。**搜索、筛选和翻页只影响预览，导出始终包含所有可导出项。** 下载 `CardPort-report.json`，再导出 `CardPort-icloud.vcf` 或 `CardPort-android.vcf`。
4. **确认目标账户后导入新文件。** 参考 [iPhone 导入 vCard](https://support.apple.com/guide/iphone/iph356499f31/ios)、[iCloud.com 导入说明](https://support.apple.com/guide/icloud/mmfba748b2/icloud)或 [Android 从文件导入](https://support.google.com/contacts/answer/15147365?co=GENIE.Platform%3DAndroid&hl=en)。先用少量样本核对姓名顺序、号码和标签，避免重复导入。

手机上的文件预览器和聊天应用可能不执行本地 HTML 脚本，或直接打开 VCF 导入界面。如果无法选取或下载文件，请在电脑浏览器中完成转换，再将输出传到目标手机。iCloud.com 的通讯录功能需要电脑或平板。

## 数据与兼容范围

| 项目 | 当前行为 |
| --- | --- |
| 输入 | 每次一个 vCard 2.1 / 3.0 文件，最多 24 MiB、25,000 个记录块。格式异常的片段也可能占用记录块。 |
| 编码 | 支持折行、Quoted-Printable 和运行环境支持的声明字符集，例如 UTF-8、GB18030。无法解码的记录会被隔离。 |
| 输出 | 两种目标均写 UTF-8 vCard 3.0，使用 CRLF 换行和 75 字节折行。缺少姓名字段时会尝试补全，并在报告中提示。 |
| 字段 | 处理姓名、电话、邮箱、地址、组织、备注、生日及 HTTP(S) 网址等。部分自定义字段和参数可能丢失。未支持的属性通常列在 `skipped` 中，`REV` 和 `PRODID` 直接省略。 |
| 头像 | 可保留带可识别 JPEG、PNG、GIF 或 BMP 文件头的内嵌 Base64 数据。工具不请求外部头像，也不验证完整图像能否解码。 |
| iPhone / iCloud | CardPort 按每张输出名片 256 KiB、每张名片的内嵌头像合计 224 KiB 检查。Apple 公布的单位是 KB，具体以上传端为准。见 [iCloud 官方限制](https://support.apple.com/en-us/103188)。 |
| Android | 放宽上面的两项大小检查，并提示部分 Apple 自定义标签可能丢失。目标服务仍有独立限制，例如 [Google 通讯录网页导入](https://support.google.com/contacts/answer/15147365?hl=en)一次超过 3,000 位可能失败。 |

共用信息来自简单比对。电话号码忽略括号、空白、点和连字符，再比较至少六位的数字串及前导 `+`；邮箱忽略首尾空白和大小写。工具不会推断国家代码、比对设备内现有联系人或自动合并。共用信息列表只提供核查线索，可能省略大量重复匹配。

**保留原件。** 报告记录序号、输入版本、输出字节数、提示、匹配序号、跳过的属性名和失败代码，不含完整名片内容，无法用于恢复隔离项。网页不请求系统通讯录权限，不上传文件或写入浏览器存储。导出的 VCF 包含个人信息，请妥善保管。之后导入云账户可能触发同步。

## 命令行

需要 Node.js 20 或更高版本。运行 CLI 无需安装 npm 依赖。

```sh
node cli.js --help
node cli.js examples/contacts.vcf ./review-iphone
node cli.js examples/contacts.vcf ./review-android --android --no-photos
```

语法为 `node cli.js INPUT.vcf NEW_DIRECTORY [--android] [--no-photos]`。默认使用 iPhone / iCloud 检查并保留内嵌头像。输出目录必须尚不存在，父目录须存在。CLI 写入 `report.json`，至少有一条可导出时才写入 `contacts.vcf`。

| 退出码 | 含义 |
| --- | --- |
| `0` | 所有记录均已转换。仍需查看提醒。 |
| `1` | 至少一条被隔离，可能全部被隔离。示例的预期退出码为 `1`，会生成 5 条联系人和 6 条报告记录。 |
| `2` | 参数、输入、解析上限或文件系统错误。例如输出目录已存在。 |

## 开发与验证

```sh
npm ci --ignore-scripts
npm test
```

修改 `src/` 或样例后运行 `npm run build` 更新单文件页面。`npm test` 会检查生成结果，并运行核心、CLI 和浏览器 DOM 交互测试。当前 14 项测试已通过，覆盖引号内的分隔符和无效生日等边界情况。无效日期会在报告中列为跳过的 `BDAY`，其余可转换字段仍可导出。

macOS 可在全新目录中运行下列检查。脚本调用 Apple Contacts 的 vCard 解析接口，只读取文件，不写入系统通讯录。

```sh
tmp="$(mktemp -d)"
rc=0
node cli.js examples/contacts.vcf "$tmp/cards" || rc=$?
test "$rc" -eq 1 && swift test/AppleImport.swift "$tmp/cards/contacts.vcf"
```

已验证示例输出的 5 条名片、4 个电话、3 个邮箱和中文姓名。另外用 [cozy/cozy-vcard 的公开 Android 样本](https://github.com/cozy/cozy-vcard/blob/master/test/android-full.vcf)做过独立回读，Apple Contacts 解析到 20 个电话和 4 个邮箱。尚未验证真机及云账户导入。反馈问题时，请用虚构联系人复现，不要上传个人通讯录。

[MIT 许可](LICENSE)
