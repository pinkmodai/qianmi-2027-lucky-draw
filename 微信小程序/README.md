# 钱米 AI 课堂 · 新年上上签微信小程序

这是与网页版独立的原生微信小程序版本，使用 WXML、WXSS 和 JavaScript 实现，不使用网页 `web-view`。

## 当前 AppID

项目配置使用当前的测试 AppID：

`wxe8fed5edffe781bf`

该 AppID 可以用于本地调试、生成预览码和真机体验，但微信返回“测试号不能使用云服务”，也不能作为正式个人小程序提交发布。

正式发布时需要替换为在 `mp.weixin.qq.com` 注册的正式个人小程序 AppID。只需要替换 `project.config.json` 中的 `appid`，不要把 AppSecret 写入项目或发给其他人。

## 已实现

- 原生首页签筒与抽签动效
- 36 个好运签结果
- 财运、健康、事业等场景和收藏签名
- 两个结果分包
- 保存好运签到相册
- 复制祝福语
- 转发给微信好友
- 分享到朋友圈的内容页配置
- 本地“我的签匣”
- 抽签记录保存在用户设备

测试号不支持云开发，因此此版本暂不向服务端上报匿名统计。切换正式 AppID 后可以接入云开发数据库和云存储。

## 目录

- `project.config.json`：微信开发者工具项目配置
- `miniprogram/pages/index`：首页与签匣
- `miniprogram/fortuneA/result`：01–18 的结果页和图片
- `miniprogram/fortuneB/result`：19–36 的结果页和图片
- `miniprogram/utils/fortune.js`：签文数据与抽签逻辑
- `miniprogram/utils/result-page.js`：结果页保存、复制、分享和再抽逻辑

## 包体

最近一次预览构建：

- 主包：约 143KB
- `fortuneA` 分包：约 1.2MB
- `fortuneB` 分包：约 1.2MB
- 总计：约 2.6MB

每个分包都低于 2MB。签图采用 432×768 的移动端压缩版本，原始高清成品图仍保存在上级项目的 `assets/fortune-final`。

## 本地开发

项目路径：

`E:\新年上上签\上上签盲盒\微信小程序`

官方 CLI：

```powershell
& 'D:\微信web开发者工具\cli.bat' open --project 'E:\新年上上签\上上签盲盒\微信小程序'
```

生成预览二维码：

```powershell
& 'D:\微信web开发者工具\cli.bat' preview --project 'E:\新年上上签\上上签盲盒\微信小程序'
```

## 正式发布还需要

1. 重置已经暴露的 AppSecret。
2. 到微信公众平台注册正式个人小程序，完成实名认证。
3. 用正式 AppID 替换测试 AppID。
4. 创建云开发环境，上传签图或使用合规业务域名。
5. 接入匿名统计云函数。
6. 通过开发者工具上传体验版。
7. 在微信公众平台填写服务类目、隐私保护指引并提交审核。
8. 审核通过后由账号本人点击发布。
